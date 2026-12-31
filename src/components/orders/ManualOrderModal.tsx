"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Minus,
  PhoneCall,
  Plus,
  Search,
  ShoppingBag,
  Store,
  UserPlus,
  X,
} from "lucide-react";
import { calcGstProfit, formatINR, formatQty, roundMoney, roundQty } from "@/lib/money";
import { generateIdempotencyKey } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Customer, Order, Product, Shop } from "@/types/database";

type OrderWithCustomer = Order & {
  customer?: { id: string; username?: string | null; udhaar_balance?: number } | null;
};

export function ManualOrderModal({
  shop,
  products,
  customers,
  onCreated,
  onClose,
}: {
  shop: Shop;
  products: Product[];
  customers: Customer[];
  onCreated: (order: OrderWithCustomer) => void;
  onClose: () => void;
}) {
  const [source, setSource] = useState<"phone" | "walk_in">("phone");
  const [customerMode, setCustomerMode] = useState<"existing" | "new">(
    customers.length > 0 ? "existing" : "new"
  );
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">("pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "udhaar">("cash");
  const [markPaid, setMarkPaid] = useState(false);
  const [note, setNote] = useState("");

  const [productQuery, setProductQuery] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  function handleSelectCustomer(id: string) {
    setSelectedCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (c) {
      setCustomerName(c.name);
      setCustomerPhone(c.phone);
      setDeliveryAddress(c.address ?? "");
    }
  }

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.name_local?.toLowerCase().includes(q) ?? false) ||
        (p.barcode?.toLowerCase().includes(q) ?? false)
    );
  }, [products, productQuery]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const product = products.find((p) => p.id === id);
        return product ? { product, qty } : null;
      })
      .filter(Boolean) as Array<{ product: Product; qty: number }>;
  }, [cart, products]);

  const totals = useMemo(() => {
    const gstInclusive = shop.gst_inclusive ?? true;
    let taxable = 0;
    let gst = 0;
    let grand = 0;
    let profit = 0;
    for (const i of cartItems) {
      const c = calcGstProfit(
        i.qty,
        Number(i.product.sell_price),
        Number(i.product.buy_price),
        Number(i.product.gst_rate ?? 0),
        gstInclusive
      );
      taxable += c.taxableAmount;
      gst += c.gstAmount;
      grand += c.lineTotal;
      profit += c.profitAmount;
    }
    return {
      taxable: roundMoney(taxable),
      gst: roundMoney(gst),
      grand: roundMoney(grand),
      profit: roundMoney(profit),
    };
  }, [cartItems, shop.gst_inclusive]);

  function updateQty(p: Product, delta: number) {
    setCart((prev) => {
      const cur = prev[p.id] ?? 0;
      const step = p.allow_loose_weight ? 0.5 : 1;
      const next = roundQty(Math.max(0, cur + delta * step));
      return { ...prev, [p.id]: next };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (cartItems.length === 0) {
      setError("Add at least one item to the order.");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setError("Enter customer name and mobile number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shop.id,
          client_request_id: generateIdempotencyKey(),
          order_source: source,
          customer_id: customerMode === "existing" ? selectedCustomerId || null : null,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          fulfillment_type: fulfillment,
          delivery_address: fulfillment === "delivery" ? deliveryAddress.trim() : "",
          payment_method: paymentMethod,
          mark_paid: paymentMethod === "udhaar" ? false : markPaid,
          note: note.trim(),
          items: cartItems.map((i) => ({ product_id: i.product.id, qty: i.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create order");
      if (data.order) {
        onCreated(data.order as OrderWithCustomer);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create order");
    } finally {
      setSubmitting(false);
    }
  }

  const prevBalance = Number(selectedCustomer?.udhaar_balance ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-2xl flex-col h-[96dvh] sm:h-auto sm:max-h-[92dvh] rounded-t-3xl sm:rounded-3xl bg-slate-50 shadow-2xl overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-5">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              New Offline / Phone Order
            </h3>
            <p className="text-[11px] font-medium text-slate-500">
              For customers without smartphones — uses the exact same stock, GST, ledger &amp; dual bills!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          {/* Order Source */}
          <div className="grid grid-cols-2 rounded-2xl bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setSource("phone")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                source === "phone" ? "bg-white text-teal-800 shadow-sm" : "text-slate-600"
              }`}
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Phone Call Order
            </button>
            <button
              type="button"
              onClick={() => setSource("walk_in")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                source === "walk_in" ? "bg-white text-teal-800 shadow-sm" : "text-slate-600"
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              Walk-in Shop Order
            </button>
          </div>

          {/* Customer Details */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-teal-700">
                Customer Details
              </p>
              {customers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomerMode(customerMode === "existing" ? "new" : "existing");
                    setSelectedCustomerId("");
                    setCustomerName("");
                    setCustomerPhone("");
                    setDeliveryAddress("");
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  <UserPlus className="h-3 w-3" />
                  {customerMode === "existing" ? "New customer" : "Pick existing"}
                </button>
              )}
            </div>

            {customerMode === "existing" && customers.length > 0 ? (
              <div>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => handleSelectCustomer(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium min-h-[46px]"
                >
                  <option value="">Select customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.phone}
                      {c.username ? ` (@${c.username})` : ""}
                      {Number(c.udhaar_balance) > 0
                        ? ` · Due ${formatINR(Number(c.udhaar_balance))}`
                        : ""}
                    </option>
                  ))}
                </select>
                {selectedCustomer && prevBalance > 0 && (
                  <p className="mt-1.5 text-[11px] font-bold text-rose-600">
                    Current pending Udhaar balance: {formatINR(prevBalance)}
                  </p>
                )}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Customer Name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ramesh"
                />
                <Input
                  label="Mobile Number"
                  required
                  inputMode="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="9845012345"
                />
              </div>
            )}
          </div>

          {/* Add Items */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-teal-700">
              Add Items ({cartItems.length} selected)
            </p>
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Search item by name or barcode..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm font-medium min-h-[44px] focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 rounded-2xl border border-slate-100">
              {filteredProducts.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">No matching products.</p>
              ) : (
                filteredProducts.map((p) => {
                  const qty = cart[p.id] ?? 0;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">{p.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatINR(Number(p.sell_price))} / {p.unit} · Stock:{" "}
                          <strong
                            className={
                              Number(p.stock_qty) <= 0 ? "text-rose-600" : "text-slate-700"
                            }
                          >
                            {formatQty(Number(p.stock_qty), p.unit)}
                          </strong>
                        </p>
                      </div>
                      {qty === 0 ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={Number(p.stock_qty) <= 0 && !shop.allow_negative_stock}
                          onClick={() => updateQty(p, 1)}
                          className="shrink-0"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1 rounded-xl bg-teal-700 text-white px-1 py-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateQty(p, -1)}
                            className="p-1 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[2.2rem] text-center text-xs font-extrabold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(p, 1)}
                            className="p-1 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Fulfillment & Payment */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setFulfillment("pickup")}
                className={`rounded-xl py-2 text-xs font-extrabold cursor-pointer ${
                  fulfillment === "pickup" ? "bg-white text-teal-800 shadow-sm" : "text-slate-500"
                }`}
              >
                Store Pickup
              </button>
              <button
                type="button"
                onClick={() => setFulfillment("delivery")}
                className={`rounded-xl py-2 text-xs font-extrabold cursor-pointer ${
                  fulfillment === "delivery" ? "bg-white text-teal-800 shadow-sm" : "text-slate-500"
                }`}
              >
                Home Delivery
              </button>
            </div>

            {fulfillment === "delivery" && (
              <Input
                label="Delivery Address"
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House / Street / Landmark"
              />
            )}

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["cash", "Cash"],
                  ["upi", "UPI"],
                  ["udhaar", "Pay Later"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(m);
                    if (m === "udhaar") setMarkPaid(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1 rounded-2xl py-2.5 px-2 text-xs font-extrabold border transition cursor-pointer ${
                    paymentMethod === m
                      ? m === "udhaar"
                        ? "bg-violet-700 text-white border-violet-700"
                        : "bg-teal-700 text-white border-teal-700"
                      : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  {m === "udhaar" && <BookOpen className="h-3.5 w-3.5" />}
                  {label}
                </button>
              ))}
            </div>

            {paymentMethod !== "udhaar" && (
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markPaid}
                  onChange={(e) => setMarkPaid(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span>Payment already received ({paymentMethod.toUpperCase()})</span>
              </label>
            )}

            <Input
              label="Note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Customer will collect at 6 PM"
            />
          </div>

          {/* Summary */}
          {cartItems.length > 0 && (
            <div className="rounded-3xl bg-slate-900 text-white p-4 space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-slate-300">
                <span>Subtotal (before GST)</span>
                <span>{formatINR(totals.taxable)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>GST</span>
                <span>{formatINR(totals.gst)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold border-t border-slate-700 pt-1.5">
                <span>Order Total</span>
                <span>{formatINR(totals.grand)}</span>
              </div>
              <div className="flex justify-between text-emerald-400 font-bold">
                <span>Est. Owner Profit</span>
                <span>{formatINR(totals.profit)}</span>
              </div>
              {paymentMethod === "udhaar" && prevBalance >= 0 && (
                <div className="flex justify-between text-amber-300 font-bold border-t border-slate-700 pt-1">
                  <span>Balance After Billing</span>
                  <span>{formatINR(prevBalance + totals.grand)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-5 pb-safe flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-[2]"
            disabled={submitting || cartItems.length === 0}
          >
            <ShoppingBag className="h-4 w-4" />
            {submitting
              ? "Saving..."
              : `Create Order · ${formatINR(totals.grand)}`}
          </Button>
        </div>
      </form>
    </div>
  );
}
