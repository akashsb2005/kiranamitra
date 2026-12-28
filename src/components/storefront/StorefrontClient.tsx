"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Minus, Plus, ShoppingBag, Store } from "lucide-react";
import { calcLineTotal, formatINR, formatQty, roundMoney, roundQty } from "@/lib/money";
import { generateIdempotencyKey } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  OrderTrackButton,
  OrderTrackerClient,
  type TrackedOrderPayload,
} from "@/components/storefront/OrderTrackerClient";
import { getShopTheme, getThemeBackgroundStyle } from "@/lib/themes";
import type { PublicCatalogProduct } from "@/types/database";

interface PublicShopInfo {
  name: string;
  name_local: string | null;
  slug: string;
  phone: string;
  address: string | null;
  allow_pickup: boolean;
  allow_delivery: boolean;
  accept_public_orders: boolean;
  default_locale: "en" | "kn";
  theme_preset?: string | null;
  theme_bg_url?: string | null;
}

export function StorefrontClient({
  shop,
  products,
  isUnavailable,
}: {
  shop: PublicShopInfo;
  products: PublicCatalogProduct[];
  isUnavailable: boolean;
}) {
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "cash">("upi");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedOrderPayload | null>(null);
  const [recentOrder, setRecentOrder] = useState<{
    order_id: string;
    order_number: string;
  } | null>(null);

  const storageKey = `kirana_last_order_${shop.slug}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setRecentOrder(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.name_local?.toLowerCase().includes(q) ?? false)
    );
  }, [products, search]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const product = products.find((p) => p.id === id);
        return product ? { product, qty } : null;
      })
      .filter(Boolean) as Array<{ product: PublicCatalogProduct; qty: number }>;
  }, [cart, products]);

  const totalAmount = useMemo(
    () =>
      roundMoney(
        cartItems.reduce(
          (s, i) => s + calcLineTotal(i.qty, Number(i.product.sell_price)),
          0
        )
      ),
    [cartItems]
  );

  function updateQty(product: PublicCatalogProduct, delta: number) {
    setCart((prev) => {
      const current = prev[product.id] ?? 0;
      const step = product.allow_loose_weight ? 0.5 : 1;
      const next = roundQty(Math.max(0, current + delta * step));
      return { ...prev, [product.id]: next };
    });
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (cartItems.length === 0) {
      setError("Add at least one item to your cart.");
      return;
    }

    setSubmitting(true);
    try {
      const submittedItems = cartItems.map((i) => ({
        name: i.product.name,
        unit: i.product.unit,
        qty: i.qty,
        line_total: calcLineTotal(i.qty, Number(i.product.sell_price)),
      }));

      const res = await fetch(`/api/public/shops/${shop.slug}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_request_id: generateIdempotencyKey(),
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          fulfillment_type: fulfillment,
          delivery_address: fulfillment === "delivery" ? address.trim() : "",
          payment_method: paymentMethod,
          note: note.trim(),
          website: "", // honeypot
          items: cartItems.map((i) => ({ product_id: i.product.id, qty: i.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not place order");
      }

      const nowIso = new Date().toISOString();
      const savedRef = {
        order_id: data.order.order_id as string,
        order_number: data.order.order_number as string,
      };
      setRecentOrder(savedRef);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(savedRef));
      } catch {
        // Ignore storage errors
      }

      setTracked({
        shop: {
          name: shop.name,
          name_local: shop.name_local,
          slug: shop.slug,
          phone: shop.phone,
        },
        order: {
          order_id: data.order.order_id,
          order_number: data.order.order_number,
          customer_name: customerName.trim(),
          fulfillment_type: fulfillment,
          payment_method: data.order.payment_method,
          payment_status: data.order.payment_status,
          status: "pending",
          total_amount: Number(data.order.total_amount),
          created_at: nowIso,
          updated_at: nowIso,
          items: submittedItems,
        },
        payment: data.payment
          ? { upiUri: data.payment.upiUri, upiId: data.payment.upiId }
          : null,
      });
      setCart({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (isUnavailable) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <Store className="mx-auto h-10 w-10 text-slate-300" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">{shop.name}</h1>
          <p className="mt-2 text-sm text-slate-600">
            Online ordering is temporarily paused. Please visit or call the shop directly at{" "}
            <strong>{shop.phone}</strong>.
          </p>
        </div>
      </div>
    );
  }

  if (tracked) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <OrderTrackerClient initialData={tracked} compact />
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setTracked(null)}
          >
            Place another order
          </Button>
        </div>
      </div>
    );
  }

  const theme = getShopTheme(shop.theme_preset);
  const bgStyle = getThemeBackgroundStyle(shop.theme_preset, shop.theme_bg_url);
  const itemCount = cartItems.length;

  return (
    <div className="relative min-h-screen pb-28 overflow-x-clip" style={bgStyle}>
      <header className="sticky top-0 z-20 border-b glass-bar px-4 py-3 shadow-[0_4px_20px_-14px_rgba(15,23,42,0.12)] pt-safe">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shrink-0 shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${theme.accentHex} 0%, #0f766e 100%)`,
              }}
            >
              <Store className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-extrabold tracking-tight text-slate-900">
                {shop.name}
              </h1>
              {shop.address && (
                <p className="truncate text-[11px] font-medium text-slate-500">
                  {shop.address}
                </p>
              )}
            </div>
          </div>

          {itemCount > 0 && (
            <a
              href="#checkout"
              className="inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm shrink-0 active:scale-95 transition tabular-nums"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{itemCount}</span>
            </a>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl p-3.5 sm:p-4 space-y-4 scene-3d">
        {recentOrder && (
          <OrderTrackButton
            href={`/s/${shop.slug}/order/${recentOrder.order_id}`}
            orderNumber={recentOrder.order_number}
          />
        )}

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search groceries..."
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium shadow-xs placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-teal-600/15 focus:border-teal-600 min-h-[48px]"
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filtered.map((p) => {
            const qty = cart[p.id] ?? 0;
            return (
              <div
                key={p.id}
                className="card-3d flex flex-col rounded-3xl p-3 overflow-hidden"
              >
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.image_url}
                    alt={p.name}
                    className="mb-2.5 h-28 w-full rounded-2xl object-cover bg-slate-100"
                  />
                ) : (
                  <div className="mb-2.5 flex h-24 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 text-teal-700/70 font-extrabold text-xl">
                    {p.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <p className="text-xs sm:text-[13px] font-bold text-slate-900 line-clamp-2 leading-snug">
                  {p.name}
                </p>
                {p.name_local && (
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {p.name_local}
                  </p>
                )}
                <div className="mt-1.5 flex items-baseline gap-1 tabular-nums">
                  <span className="text-sm font-extrabold text-teal-800">
                    {formatINR(Number(p.sell_price))}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    / {p.unit}
                  </span>
                </div>

                <div className="mt-auto pt-3">
                  {!p.in_stock ? (
                    <span className="block rounded-xl bg-slate-100 py-2 text-center text-[11px] font-bold text-slate-400">
                      Out of stock
                    </span>
                  ) : qty === 0 ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full border-teal-200 text-teal-800 hover:bg-teal-50 font-extrabold"
                      onClick={() => updateQty(p, 1)}
                    >
                      <Plus className="h-3.5 w-3.5" /> ADD
                    </Button>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 text-white px-1 py-0.5 shadow-sm">
                      <button
                        type="button"
                        onClick={() => updateQty(p, -1)}
                        className="p-1.5 active:scale-90 transition cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-extrabold tabular-nums">
                        {formatQty(qty, p.allow_loose_weight ? p.unit : undefined)}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(p, 1)}
                        className="p-1.5 active:scale-90 transition cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Checkout form */}
        {cartItems.length > 0 && (
          <form
            id="checkout"
            onSubmit={handlePlaceOrder}
            className="card-3d rounded-3xl border-2 border-teal-600/50 p-5 space-y-4 scroll-mt-20"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                <span>Your Order ({cartItems.length})</span>
              </div>
              <span className="text-lg font-extrabold text-teal-800 tabular-nums">
                {formatINR(totalAmount)}
              </span>
            </div>

            {error && (
              <p className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Your Name"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Suresh"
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

            {shop.allow_delivery && (
              <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setFulfillment("pickup")}
                  className={`rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                    fulfillment === "pickup"
                      ? "bg-white text-teal-800 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  Store Pickup
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment("delivery")}
                  className={`rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                    fulfillment === "delivery"
                      ? "bg-white text-teal-800 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  Home Delivery
                </button>
              </div>
            )}

            {fulfillment === "delivery" && (
              <Input
                label="Delivery Address"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            )}

            <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setPaymentMethod("upi")}
                className={`rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                  paymentMethod === "upi"
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                UPI (Pay after order)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("cash")}
                className={`rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                  paymentMethod === "cash"
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                Cash
              </button>
            </div>

            <Input
              label="Note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any instructions..."
            />

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? "Placing order..." : `Place Order · ${formatINR(totalAmount)}`}
            </Button>
          </form>
        )}
      </main>

      {/* Floating View Cart Pill */}
      {itemCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-20 p-3 pb-safe pointer-events-none">
          <a
            href="#checkout"
            className="pointer-events-auto mx-auto flex max-w-2xl items-center justify-between rounded-2xl bg-gradient-to-r from-teal-800 to-teal-600 px-5 py-3.5 text-white shadow-[0_14px_30px_-10px_rgba(4,47,46,0.65)] active:scale-[0.98] transition"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <span className="text-xs sm:text-sm font-extrabold tabular-nums">
                {itemCount} {itemCount === 1 ? "item" : "items"} · {formatINR(totalAmount)}
              </span>
            </div>
            <span className="text-xs sm:text-sm font-extrabold">Checkout →</span>
          </a>
        </div>
      )}
    </div>
  );
}

