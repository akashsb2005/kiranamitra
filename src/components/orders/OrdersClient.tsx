"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, ClipboardList, MessageCircle, Phone, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR, formatQty } from "@/lib/money";
import { buildOrderStatusMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/Button";
import type { Order, OrderStatus } from "@/types/database";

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
  shopId,
  shopName,
  shopSlug,
  isWritable,
  initialOrders,
}: {
  shopId: string;
  shopName: string;
  shopSlug: string;
  isWritable: boolean;
  initialOrders: Order[];
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [liveBadge, setLiveBadge] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  // Subscribe to Realtime orders for live owner alerts
  useEffect(() => {
    const supabase = createClient();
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
            .select("*, order_items(*)")
            .eq("id", newId)
            .single();
          if (data) {
            setOrders((prev) => [data as Order, ...prev.filter((o) => o.id !== newId)]);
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

    return () => {
      supabase.removeChannel(channel);
    };
  }, [shopId]);

  async function handleConfirmPaid(order: Order) {
    setBusyId(order.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("confirm_order_payment", {
        p_shop_id: shopId,
        p_order_id: order.id,
        p_payment_ref: null,
      });
      if (error) throw error;
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, payment_status: "paid" } : o))
      );
      showToast(`Payment confirmed for ${order.order_number}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to confirm payment");
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatus(order: Order, next: OrderStatus) {
    setBusyId(order.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("transition_order_status", {
        p_shop_id: shopId,
        p_order_id: order.id,
        p_next_status: next,
      });
      if (error) throw error;
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: next } : o))
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Status update failed");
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

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold text-slate-900">QR Orders</h2>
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
          Live alerts on
        </button>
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
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        order.payment_status === "paid"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {order.payment_method} · {order.payment_status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {order.customer_name} ·{" "}
                    <a href={`tel:${order.customer_phone}`} className="inline-flex items-center gap-0.5 text-teal-700 font-semibold">
                      <Phone className="h-3 w-3" /> {order.customer_phone}
                    </a>
                    {" · "}
                    <span className="capitalize">{order.fulfillment_type}</span>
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
                </div>
              )}

              <div className="flex flex-wrap gap-2">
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
                    onClick={() => handleStatus(order, "completed")}
                  >
                    Complete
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
    </div>
  );
}

