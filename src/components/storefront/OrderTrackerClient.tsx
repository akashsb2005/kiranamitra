"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  Clock,
  Copy,
  ImagePlus,
  PackageCheck,
  Phone,
  RefreshCw,
  ShoppingBag,
  Store,
  Upload,
  XCircle,
} from "lucide-react";
import { formatINR, formatQty } from "@/lib/money";
import { getShopTheme, getThemeBackgroundStyle } from "@/lib/themes";
import { Button } from "@/components/ui/Button";
import type { FulfillmentType, OrderPaymentMethod, OrderStatus, PaymentStatus } from "@/types/database";

export interface TrackedOrderPayload {
  shop: {
    name: string;
    name_local: string | null;
    slug: string;
    phone: string;
    theme_preset?: string | null;
    theme_bg_url?: string | null;
  };
  order: {
    order_id: string;
    order_number: string;
    customer_name: string;
    fulfillment_type: FulfillmentType;
    payment_method: OrderPaymentMethod;
    payment_status: PaymentStatus;
    status: OrderStatus;
    total_amount: number;
    proof_uploaded?: boolean;
    proof_uploaded_at?: string | null;
    created_at: string;
    updated_at: string;
    items: Array<{ name: string; unit: string; qty: number; line_total: number }>;
  };
  payment: { upiUri?: string; upiId?: string } | null;
}

const STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: "pending", label: "Order Sent" },
  { key: "accepted", label: "Accepted" },
  { key: "ready", label: "Ready" },
  { key: "completed", label: "Completed" },
];

const STATUS_INDEX: Record<OrderStatus, number> = {
  pending: 0,
  accepted: 1,
  ready: 2,
  completed: 3,
  rejected: -1,
  cancelled: -1,
};

function statusLabel(status: OrderStatus, fulfillment: FulfillmentType): string {
  switch (status) {
    case "pending":
      return "Waiting for shop to accept your order...";
    case "accepted":
      return "Shop accepted your order and is packing it!";
    case "ready":
      return fulfillment === "delivery"
        ? "Your order is packed and ready for delivery!"
        : "Your order is ready for pickup at the shop!";
    case "completed":
      return "Order completed. Thank you for shopping!";
    case "rejected":
      return "Sorry, the shop could not accept this order.";
    case "cancelled":
      return "This order was cancelled.";
  }
}

function playUpdateSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Autoplay may be blocked on some devices
  }
}

export function OrderTrackerClient({
  initialData,
  compact = false,
}: {
  initialData: TrackedOrderPayload;
  compact?: boolean;
}) {
  const [data, setData] = useState<TrackedOrderPayload>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [updateBanner, setUpdateBanner] = useState<string | null>(null);
  const [upiQr, setUpiQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [proofNote, setProofNote] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const [proofSent, setProofSent] = useState(Boolean(initialData.order.proof_uploaded));

  const prevStatusRef = useRef(initialData.order.status);
  const prevPayRef = useRef(initialData.order.payment_status);

  useEffect(() => {
    if (data.order.proof_uploaded) setProofSent(true);
  }, [data.order.proof_uploaded]);

  async function handleProofUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProofError(null);
    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (proofNote.trim()) fd.append("note", proofNote.trim());
      const res = await fetch(
        `/api/public/shops/${shop.slug}/orders/${order.order_id}/proof`,
        {
          method: "POST",
          body: fd,
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not upload screenshot");
      setProofSent(true);
      setData((prev) => ({
        ...prev,
        order: {
          ...prev.order,
          payment_status: "awaiting_verification",
          proof_uploaded: true,
          proof_uploaded_at: json.proof_uploaded_at ?? new Date().toISOString(),
        },
      }));
    } catch (err) {
      setProofError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingProof(false);
    }
  }

  const { order, shop, payment } = data;
  const isTerminal =
    order.status === "completed" ||
    order.status === "rejected" ||
    order.status === "cancelled";

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifEnabled(Notification.permission === "granted");
    }
  }, []);

  // Render UPI QR fallback when unpaid
  useEffect(() => {
    const uri = payment?.upiUri;
    if (!uri) {
      setUpiQr(null);
      return;
    }
    import("qrcode").then((QRCode) => {
      QRCode.toDataURL(uri, { width: 200, margin: 1 })
        .then(setUpiQr)
        .catch(() => setUpiQr(null));
    });
  }, [payment?.upiUri]);

  async function enableNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotifEnabled(perm === "granted");
    if (perm === "granted") {
      playUpdateSound();
    }
  }

  async function fetchLatest(manual = false) {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch(
        `/api/public/shops/${shop.slug}/orders/${order.order_id}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const next = (await res.json()) as TrackedOrderPayload & { ok: boolean };
      if (!next.ok) return;

      const statusChanged = next.order.status !== prevStatusRef.current;
      const payChanged = next.order.payment_status !== prevPayRef.current;

      if (statusChanged || payChanged) {
        const msg = payChanged && next.order.payment_status === "paid"
          ? `Payment confirmed for ${next.order.order_number}!`
          : statusLabel(next.order.status, next.order.fulfillment_type);

        setUpdateBanner(msg);
        playUpdateSound();
        if (navigator.vibrate) navigator.vibrate([100, 60, 100]);

        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification(`${next.shop.name} · ${next.order.order_number}`, {
              body: msg,
            });
          } catch {
            // Mobile browsers sometimes require SW notification
          }
        }
      }

      prevStatusRef.current = next.order.status;
      prevPayRef.current = next.order.payment_status;
      setData({ shop: next.shop, order: next.order, payment: next.payment });
    } finally {
      if (manual) setRefreshing(false);
    }
  }

  // Poll every 5s while order is active (safe, RLS-preserving, flaky-network friendly)
  useEffect(() => {
    if (isTerminal) return;
    const timer = setInterval(() => {
      fetchLatest(false);
    }, 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.order_id, shop.slug, isTerminal]);

  async function copyValue(key: string, val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(key);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  const activeIdx = STATUS_INDEX[order.status];
  const isCancelledOrRejected = activeIdx === -1;

  const content = (
    <div className="space-y-4">
      {updateBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{updateBanner}</span>
        </div>
      )}

      {/* Order header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-500">{shop.name}</p>
          <h2 className="text-xl font-extrabold text-slate-900">{order.order_number}</h2>
          <p className="text-xs text-slate-600 capitalize">
            {order.fulfillment_type} · {formatINR(order.total_amount)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchLatest(true)}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Payment & live status badges */}
      <div className="flex flex-wrap gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase ${
            isCancelledOrRejected
              ? "bg-red-100 text-red-700"
              : order.status === "ready" || order.status === "completed"
              ? "bg-emerald-100 text-emerald-800"
              : "bg-teal-100 text-teal-800"
          }`}
        >
          {order.status === "pending" && <Clock className="h-3.5 w-3.5" />}
          {order.status === "ready" && <PackageCheck className="h-3.5 w-3.5" />}
          {order.status}
        </span>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase ${
            order.payment_status === "paid"
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-100 text-amber-900"
          }`}
        >
          {order.payment_method} ·{" "}
          {order.payment_status === "paid" ? "PAID (CONFIRMED)" : order.payment_status}
        </span>
      </div>

      {/* Live status message */}
      <p
        className={`rounded-xl px-3.5 py-3 text-sm font-semibold ${
          isCancelledOrRejected
            ? "bg-red-50 text-red-800 border border-red-200"
            : order.status === "ready" || order.status === "completed"
            ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
            : "bg-teal-50 text-teal-900 border border-teal-200"
        }`}
      >
        {statusLabel(order.status, order.fulfillment_type)}
      </p>

      {/* Stepper */}
      {isCancelledOrRejected ? (
        <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
          <XCircle className="h-5 w-5" />
          <span>Order {order.status}</span>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {STEPS.map((step, idx) => {
            const done = idx <= activeIdx;
            return (
              <div key={step.key} className="text-center">
                <div
                  className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                    done ? "bg-teal-700 text-white" : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {idx + 1}
                </div>
                <p
                  className={`mt-1 text-[10px] font-bold leading-tight ${
                    done ? "text-teal-800" : "text-slate-400"
                  }`}
                >
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Notification opt-in */}
      {!isTerminal && !notifEnabled && typeof window !== "undefined" && "Notification" in window && (
        <button
          type="button"
          onClick={enableNotifications}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-3 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-50"
        >
          <Bell className="h-4 w-4" />
          Notify me when owner updates order
        </button>
      )}

      {!isTerminal && (
        <p className="text-center text-[11px] text-slate-400">
          Auto-updating live every 5 seconds · Keep this link handy
        </p>
      )}

      {/* UPI retry section if still unpaid */}
      {order.payment_method === "upi" &&
        order.payment_status !== "paid" &&
        !isCancelledOrRejected &&
        payment && (
          <div className="space-y-2.5 rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 text-center">
            <p className="text-xs text-slate-700">
              Opening the UPI app <strong>does not</strong> mark the order paid — the owner confirms receipt manually.
            </p>
            {payment.upiUri && (
              <a
                href={payment.upiUri}
                className="inline-flex w-full items-center justify-center rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800 min-h-[46px]"
              >
                Open UPI App to Pay {formatINR(order.total_amount)}
              </a>
            )}
            {upiQr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={upiQr}
                alt="UPI QR"
                className="mx-auto h-40 w-40 rounded-xl border border-slate-200 bg-white p-1.5"
              />
            )}
            {payment.upiId && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs">
                <span className="font-mono font-semibold truncate">{payment.upiId}</span>
                <button
                  type="button"
                  onClick={() => copyValue("upi", payment.upiId!)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-700 shrink-0"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied === "upi" ? "Copied" : "Copy UPI ID"}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => copyValue("amt", order.total_amount.toFixed(2))}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied === "amt"
                ? "Amount Copied!"
                : `Copy Amount (${formatINR(order.total_amount)})`}
            </button>

            {/* Private Payment Screenshot Upload (received ONLY in Owner Portal) */}
            <div className="mt-3 border-t border-teal-200/80 pt-3 text-left space-y-2">
              <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <ImagePlus className="h-4 w-4 text-teal-700" />
                Already paid? Send screenshot to shop owner
              </p>
              <p className="text-[11px] text-slate-500">
                Private &amp; secure — only the shop owner can view your payment screenshot.
              </p>

              {proofSent && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Screenshot sent to shop owner! Waiting for owner confirmation.
                  </span>
                </div>
              )}

              {proofError && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {proofError}
                </p>
              )}

              <input
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                placeholder="Optional: UTR / Transaction Ref No."
                maxLength={64}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium min-h-[40px]"
              />

              <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm active:scale-[0.98] transition-transform min-h-[44px]">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingProof}
                  onChange={handleProofUpload}
                  className="hidden"
                />
                <Upload className="h-4 w-4" />
                <span>
                  {uploadingProof
                    ? "Sending screenshot..."
                    : proofSent
                    ? "Replace Payment Screenshot"
                    : "Upload Payment Screenshot"}
                </span>
              </label>
            </div>
          </div>
        )}

      {/* Items summary */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-slate-700">
          <ShoppingBag className="h-3.5 w-3.5" />
          Items ({order.items.length})
        </div>
        {order.items.map((item, i) => (
          <div key={i} className="flex justify-between">
            <span>
              {item.name} ({formatQty(item.qty, item.unit)})
            </span>
            <span className="font-semibold">{formatINR(item.line_total)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t border-slate-200 pt-1.5 font-extrabold text-slate-900">
          <span>Total</span>
          <span>{formatINR(order.total_amount)}</span>
        </div>
      </div>

      {/* Contact & navigation */}
      <div className="flex gap-2">
        <a
          href={`tel:${shop.phone}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 min-h-[42px]"
        >
          <Phone className="h-4 w-4 text-teal-700" /> Call Shop
        </a>
        {!compact && (
          <Link
            href={`/s/${shop.slug}`}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-teal-800 min-h-[42px]"
          >
            <Store className="h-4 w-4" /> Shop Catalog
          </Link>
        )}
      </div>

      {compact && (
        <Link
          href={`/s/${shop.slug}/order/${order.order_id}`}
          className="block text-center text-xs font-bold text-teal-700 underline"
        >
          Bookmark / open live tracking link →
        </Link>
      )}
    </div>
  );

  if (compact) return content;

  const theme = getShopTheme(shop.theme_preset);
  const bgStyle = getThemeBackgroundStyle(shop.theme_preset, shop.theme_bg_url);

  return (
    <div
      className="relative min-h-screen p-4 flex items-center justify-center overflow-x-clip scene-3d"
      style={bgStyle}
    >
      <div
        aria-hidden
        className="ambient-orb fixed -top-24 -left-24 h-72 w-72 rounded-full blur-3xl opacity-70"
        style={{ background: theme.orbA }}
      />
      <div
        aria-hidden
        className="ambient-orb fixed bottom-0 -right-24 h-72 w-72 rounded-full blur-3xl opacity-70"
        style={{ background: theme.orbB, animationDelay: "-5s" }}
      />
      <div className="relative z-10 w-full max-w-md card-3d rounded-3xl p-5">
        {content}
      </div>
    </div>
  );
}

export function OrderTrackButton({
  href,
  orderNumber,
}: {
  href: string;
  orderNumber: string;
}) {
  return (
    <Link href={href} className="block">
      <Button variant="secondary" className="w-full">
        <PackageCheck className="h-4 w-4" />
        Track your latest order ({orderNumber}) →
      </Button>
    </Link>
  );
}
