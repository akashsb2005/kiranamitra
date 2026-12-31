"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Image as ImageIcon,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  X,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR, formatQty } from "@/lib/money";
import { buildOrderStatusMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/Button";
import { DualBillModal, type DualBillData } from "@/components/orders/DualBillModal";
import { ManualOrderModal } from "@/components/orders/ManualOrderModal";
import type { Customer, Order, OrderStatus, Product, Shop } from "@/types/database";

type OrderWithCustomer = Order & {
  customer?: { id: string; username?: string | null; udhaar_balance?: number } | null;
};

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1108, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // Autoplay may be blocked until first user tap
  }
}

export function OrdersClient({
  shop,
  isOwner,
  isWritable,
  initialOrders,
  products = [],
  customers = [],
}: {
  shop: Shop;
  isOwner: boolean;
  isWritable: boolean;
  initialOrders: OrderWithCustomer[];
  products?: Product[];
  customers?: Customer[];
}) {
  const router = useRouter();
  const shopId = shop.id;
  const shopName = shop.name;
  const shopSlug = shop.slug;
  const [orders, setOrders] = useState<OrderWithCustomer[]>(initialOrders);
  const [liveBadge, setLiveBadge] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dualBill, setDualBill] = useState<DualBillData | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [proofModal, setProofModal] = useState<{
    order: OrderWithCustomer;
    signedUrl: string;
    note: string | null;
    uploadedAt: string | null;
  } | null>(null);
  const [loadingProofId, setLoadingProofId] = useState<string | null>(null);

  async function handleViewProof(order: OrderWithCustomer) {
    setLoadingProofId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}/proof`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load payment proof");
      setProofModal({
        order,
        signedUrl: data.signed_url,
        note: data.note ?? null,
        uploadedAt: data.uploaded_at ?? null,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load payment proof");
    } finally {
      setLoadingProofId(null);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  // Subscribe to Realtime orders + automatic 5s polling fallback so orders NEVER require manual refresh
  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function syncLatestOrders(showNewToast: boolean) {
      if (cancelled) return;
      const { data } = await supabase
        .from("orders")
        .select("*, order_items(*), customer:customers(id, username, udhaar_balance)")
        .eq("shop_id", shopId)
        .order("created_at", { ascending: false })
        .limit(60);
      if (cancelled || !data) return;
      const fetched = data as OrderWithCustomer[];
      setOrders((prev) => {
        if (showNewToast && prev.length > 0) {
          const prevIds = new Set(prev.map((o) => o.id));
          const newest = fetched.find((o) => !prevIds.has(o.id));
          if (newest) {
            playChime();
            setLiveBadge(true);
            showToast(`New order: ${newest.order_number}`);
          }
        }
        return fetched;
      });
    }

    const channel = supabase
      .channel(`orders-${shopId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `shop_id=eq.${shopId}`,
        },
        async (payload) => {
          playChime();
          setLiveBadge(true);
          const newId = (payload.new as { id: string }).id;
          const { data } = await supabase
            .from("orders")
            .select("*, order_items(*), customer:customers(id, username, udhaar_balance)")
            .eq("id", newId)
            .single();
          if (data && !cancelled) {
            setOrders((prev) => [data as OrderWithCustomer, ...prev.filter((o) => o.id !== newId)]);
            showToast(`New order: ${(data as Order).order_number}`);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          const updated = payload.new as Order;
          setOrders((prev) =>
            prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
          );
        }
      )
      .subscribe();

    // Reliable polling fallback for mobile networks where WebSockets drop or sleep
    const pollTimer = setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        syncLatestOrders(true).catch(() => {});
      }
    }, 5000);

    const onFocusOrVisible = () => {
      if (!document.hidden) {
        syncLatestOrders(true).catch(() => {});
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      supabase.removeChannel(channel);
    };
  }, [shopId]);

  async function handleConfirmPaid(order: Order) {
    setBusyId(order.id);
    const prevStatus = order.payment_status;
    // Optimistic instant visual update on button tap
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, payment_status: "paid" } : o))
    );
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("confirm_order_payment", {
        p_shop_id: shopId,
        p_order_id: order.id,
        p_payment_ref: null,
      });
      if (error) throw error;
      showToast(`Payment confirmed for ${order.order_number}`);
    } catch (err) {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, payment_status: prevStatus } : o))
      );
      showToast(err instanceof Error ? err.message : "Failed to confirm payment");
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatus(order: Order, next: OrderStatus) {
    setBusyId(order.id);
    const prevStatus = order.status;
    // Optimistic instant visual update on button tap
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, status: next } : o))
    );
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("transition_order_status", {
        p_shop_id: shopId,
        p_order_id: order.id,
        p_next_status: next,
      });
      if (error) throw error;
    } catch (err) {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: prevStatus } : o))
      );
      showToast(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleGenerateBill(order: OrderWithCustomer) {
    setBusyId(order.id);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("convert_order_to_bill", {
        p_shop_id: shopId,
        p_order_id: order.id,
        p_discount_amount: 0,
      });
      if (error) throw error;
      const res = data as {
        bill_id: string;
        bill_number: string;
        subtotal: number;
        discount_amount: number;
        gst_total: number;
        total_amount: number;
        cost_total?: number;
        profit_total: number;
        previous_balance?: number;
        new_balance?: number;
      };

      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                bill_id: res.bill_id,
                status: "completed",
                gst_total: res.gst_total,
                profit_total: res.profit_total,
                customer: o.customer
                  ? { ...o.customer, udhaar_balance: res.new_balance ?? o.customer.udhaar_balance }
                  : o.customer,
              }
            : o
        )
      );

      // Load full bill items for BOTH Customer Bill & Private Owner Profit Bill
      const { data: fullBill } = await supabase
        .from("bills")
        .select("*, bill_items(*)")
        .eq("id", res.bill_id)
        .single();

      if (fullBill) {
        setDualBill({
          shopName: shop.name,
          shopAddress: shop.address,
          shopPhone: shop.phone,
          gstin: shop.gstin,
          footer: shop.receipt_footer,
          billNumber: fullBill.bill_number,
          orderNumber: order.order_number,
          billedAt: fullBill.billed_at,
          paymentMethod: fullBill.payment_method,
          paymentStatus: fullBill.payment_status,
          customerName: order.customer_name,
          customerPhone: order.customer_phone,
          customerUsername: order.customer?.username ?? null,
          subtotal: Number(fullBill.subtotal),
          discountAmount: Number(fullBill.discount_amount),
          gstTotal: Number(fullBill.gst_total ?? 0),
          totalAmount: Number(fullBill.total_amount),
          costTotal: Number(fullBill.cost_total ?? res.cost_total ?? 0),
          profitTotal: Number(fullBill.profit_total ?? res.profit_total ?? 0),
          paidAmount: Number(fullBill.paid_amount ?? 0),
          udhaarAmount: Number(fullBill.udhaar_amount ?? 0),
          previousBalance: Number(fullBill.previous_balance ?? res.previous_balance ?? 0),
          newBalance: Number(fullBill.new_balance ?? res.new_balance ?? 0),
          items: (fullBill.bill_items ?? []).map(
            (i: {
              product_name_snapshot: string;
              qty: number;
              unit_snapshot: string;
              unit_sell_price: number;
              unit_buy_price: number;
              gst_rate?: number;
              gst_amount?: number;
              line_total: number;
              line_cost: number;
              profit_amount?: number;
            }) => ({
              name: i.product_name_snapshot,
              qty: Number(i.qty),
              unit: i.unit_snapshot,
              unitSellPrice: Number(i.unit_sell_price),
              unitBuyPrice: Number(i.unit_buy_price),
              gstRate: Number(i.gst_rate ?? 0),
              gstAmount: Number(i.gst_amount ?? 0),
              lineTotal: Number(i.line_total),
              lineCost: Number(i.line_cost ?? 0),
              profitAmount: Number(i.profit_amount ?? 0),
            })
          ),
        });
      }
      showToast(
        order.payment_method === "udhaar"
          ? `Order completed · Stock & Ledger updated · Dual Bills ${res.bill_number} ready!`
          : `Order completed · Stock updated · Dual Bills ${res.bill_number} ready!`
      );
      router.refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not generate bill");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-4 right-4 z-50 rounded-xl bg-teal-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="text-xl font-extrabold text-slate-900">Orders</h2>
          <button
            type="button"
            onClick={() => {
              setLiveBadge(false);
              playChime();
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
              liveBadge
                ? "bg-amber-100 border-amber-300 text-amber-900 animate-pulse"
                : "bg-teal-50 border-teal-200 text-teal-800"
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            Live
          </button>
        </div>
        <Button
          size="sm"
          disabled={!isWritable}
          onClick={() => setManualModalOpen(true)}
        >
          <Plus className="h-4 w-4" />
          New Phone / Walk-in Order
        </Button>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <ClipboardList className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-2 text-sm font-bold text-slate-700">No QR orders yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Print your shop QR poster from Settings to start receiving live orders.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-slate-900">
                      {order.order_number}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                      {order.status}
                    </span>
                    {order.order_source && order.order_source !== "qr" && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-800">
                        {order.order_source === "phone" ? "Phone Order" : "Walk-in"}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        order.payment_status === "paid"
                          ? "bg-emerald-100 text-emerald-800"
                          : order.payment_method === "udhaar"
                          ? "bg-violet-100 text-violet-900"
                          : order.payment_status === "awaiting_verification"
                          ? "bg-indigo-100 text-indigo-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {order.payment_method === "udhaar" ? "PAY LATER (UDHAAR)" : order.payment_method} · {order.payment_status.replace(/_/g, " ")}
                    </span>
                    {order.payment_proof_path && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                        <ImageIcon className="h-3 w-3" />
                        Proof Sent
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {order.customer_name}
                    {order.customer?.username && (
                      <span className="font-bold text-teal-700"> (@{order.customer.username})</span>
                    )}{" "}
                    ·{" "}
                    <a href={`tel:${order.customer_phone}`} className="inline-flex items-center gap-0.5 text-teal-700 font-semibold">
                      <Phone className="h-3 w-3" /> {order.customer_phone}
                    </a>
                    {" · "}
                    <span className="capitalize">{order.fulfillment_type}</span>
                    {Number(order.customer?.udhaar_balance ?? 0) > 0 && (
                      <span className="ml-1.5 font-bold text-rose-600">
                        · Due: {formatINR(Number(order.customer?.udhaar_balance ?? 0))}
                      </span>
                    )}
                  </p>
                </div>
                <span className="text-base font-extrabold text-teal-800 shrink-0">
                  {formatINR(Number(order.total_amount))}
                </span>
              </div>

              {order.order_items && order.order_items.length > 0 && (
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs space-y-1">
                  {order.order_items.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span>
                        {item.product_name_snapshot} ({formatQty(Number(item.qty), item.unit_snapshot)})
                      </span>
                      <span className="font-semibold">{formatINR(Number(item.line_total))}</span>
                    </div>
                  ))}
                  {isOwner && (Number(order.gst_total ?? 0) > 0 || Number(order.profit_total ?? 0) !== 0) && (
                    <div className="flex justify-between border-t border-slate-200 pt-1 text-[11px]">
                      <span className="text-slate-500">
                        GST: {formatINR(Number(order.gst_total ?? 0))}
                      </span>
                      <span className="font-bold text-emerald-700">
                        Order Profit: {formatINR(Number(order.profit_total ?? 0))}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {order.payment_proof_path && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={loadingProofId === order.id}
                    onClick={() => handleViewProof(order)}
                    className="border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-indigo-700" />
                    {loadingProofId === order.id ? "Loading..." : "View Payment Screenshot"}
                  </Button>
                )}
                {order.status !== "rejected" && order.status !== "cancelled" && (
                  <Button
                    size="sm"
                    variant={order.bill_id ? "outline" : "primary"}
                    disabled={!isWritable || busyId === order.id}
                    onClick={() => handleGenerateBill(order)}
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    {order.bill_id ? "View Dual Bills" : "Complete & Generate Bills"}
                  </Button>
                )}
                {order.payment_status !== "paid" &&
                  order.status !== "rejected" &&
                  order.status !== "cancelled" && (
                    <Button
                      size="sm"
                      disabled={!isWritable || busyId === order.id}
                      onClick={() => handleConfirmPaid(order)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark {order.payment_method.toUpperCase()} Paid
                    </Button>
                  )}

                {order.status === "pending" && (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!isWritable || busyId === order.id}
                      onClick={() => handleStatus(order, "accepted")}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={!isWritable || busyId === order.id}
                      onClick={() => handleStatus(order, "rejected")}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </>
                )}

                {order.status === "accepted" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!isWritable || busyId === order.id}
                    onClick={() => handleStatus(order, "ready")}
                  >
                    Mark Ready
                  </Button>
                )}

                {(order.status === "accepted" || order.status === "ready") && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!isWritable || busyId === order.id}
                    onClick={() => handleGenerateBill(order)}
                  >
                    Complete &amp; Bill
                  </Button>
                )}

                <a
                  href={buildWhatsAppUrl(
                    order.customer_phone,
                    buildOrderStatusMessage({
                      shopName,
                      customerName: order.customer_name,
                      orderNumber: order.order_number,
                      status: order.status,
                      paymentStatus: order.payment_status,
                      totalAmount: Number(order.total_amount),
                      trackingUrl:
                        typeof window !== "undefined"
                          ? `${window.location.origin}/s/${shopSlug}/order/${order.id}`
                          : `/s/${shopSlug}/order/${order.id}`,
                    })
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[36px]"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Notify Customer
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
      {manualModalOpen && (
        <ManualOrderModal
          shop={shop}
          products={products}
          customers={customers}
          onCreated={(created) => {
            setOrders((prev) => [created, ...prev.filter((o) => o.id !== created.id)]);
            const handle = created.customer?.username ? ` · Portal @${created.customer.username}` : "";
            showToast(
              `Order ${created.order_number} created${handle} — stock updated!`
            );
            router.refresh();
          }}
          onClose={() => setManualModalOpen(false)}
        />
      )}
      {dualBill && (
        <DualBillModal
          bill={dualBill}
          isOwner={isOwner}
          onClose={() => setDualBill(null)}
        />
      )}

      {/* Owner-Only Private UPI Payment Screenshot Modal */}
      {proofModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  UPI Payment Proof · {proofModal.order.order_number}
                </h3>
                <p className="text-xs text-slate-500">
                  {proofModal.order.customer_name} ·{" "}
                  <strong>{formatINR(Number(proofModal.order.total_amount))}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofModal(null)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={proofModal.signedUrl}
                alt="Customer UPI payment screenshot"
                className="max-h-[55vh] w-auto rounded-xl object-contain"
              />
            </div>

            <div className="space-y-1 text-xs text-slate-600">
              {proofModal.note && (
                <p>
                  UTR / Ref: <strong className="font-mono text-slate-900">{proofModal.note}</strong>
                </p>
              )}
              {proofModal.uploadedAt && (
                <p>
                  Uploaded: {new Date(proofModal.uploadedAt).toLocaleString("en-IN")}
                </p>
              )}
              <p className="text-[11px] text-amber-700 font-medium">
                Always double-check your bank/UPI app before marking paid.
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setProofModal(null)}
              >
                Close
              </Button>
              {proofModal.order.payment_status !== "paid" && isWritable && (
                <Button
                  className="flex-1"
                  disabled={busyId === proofModal.order.id}
                  onClick={async () => {
                    const target = proofModal.order;
                    setProofModal(null);
                    await handleConfirmPaid(target);
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm UPI Paid
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

