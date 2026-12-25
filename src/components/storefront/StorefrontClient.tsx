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

  return (
    <div className="relative min-h-screen pb-24 overflow-x-clip" style={bgStyle}>
      <div
        aria-hidden
        className="ambient-orb fixed -top-24 -left-24 h-72 w-72 rounded-full blur-3xl opacity-70"
        style={{ background: theme.orbA }}
      />
      <div
        aria-hidden
        className="ambient-orb fixed bottom-10 -right-24 h-72 w-72 rounded-full blur-3xl opacity-70"
        style={{ background: theme.orbB, animationDelay: "-5s" }}
      />
      <header className="sticky top-0 z-20 border-b border-white/60 glass-bar px-4 py-3 shadow-xs">
        <div className="mx-auto flex max-w-2xl items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shrink-0">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-extrabold text-slate-900">{shop.name}</h1>
            {shop.address && (
              <p className="truncate text-[11px] text-slate-500">{shop.address}</p>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl p-4 space-y-4 scene-3d">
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
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
        />

        <div className="grid grid-cols-2 gap-3">
          {filtered.map((p) => {
            const qty = cart[p.id] ?? 0;
            return (
              <div
                key={p.id}
                className="card-3d flex flex-col rounded-2xl p-3"
              >
                {p.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.image_url}
                    alt={p.name}
                    className="mb-2 h-24 w-full rounded-xl object-cover"
                  />
                )}
                <p className="text-xs font-bold text-slate-900 line-clamp-2">{p.name}</p>
                {p.name_local && (
                  <p className="text-[11px] text-slate-500 truncate">{p.name_local}</p>
                )}
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-sm font-extrabold text-teal-800">
                    {formatINR(Number(p.sell_price))}
                  </span>
                  <span className="text-[10px] text-slate-500">/ {p.unit}</span>
                </div>

                <div className="mt-auto pt-2.5">
                  {!p.in_stock ? (
                    <span className="block rounded-lg bg-slate-100 py-1.5 text-center text-[11px] font-semibold text-slate-400">
                      Out of stock
                    </span>
                  ) : qty === 0 ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => updateQty(p, 1)}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </Button>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-teal-700 bg-teal-50 px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() => updateQty(p, -1)}
                        className="p-1.5 text-teal-800"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-bold text-teal-900">
                        {formatQty(qty, p.allow_loose_weight ? p.unit : undefined)}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(p, 1)}
                        className="p-1.5 text-teal-800"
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
            onSubmit={handlePlaceOrder}
            className="rounded-2xl border-2 border-teal-700 bg-white p-4 space-y-3 shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShoppingBag className="h-4 w-4 text-teal-700" />
                <span>Your Order ({cartItems.length})</span>
              </div>
              <span className="text-base font-extrabold text-teal-800">
                {formatINR(totalAmount)}
              </span>
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">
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
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillment("pickup")}
                  className={`rounded-xl py-2 text-xs font-bold border ${
                    fulfillment === "pickup"
                      ? "bg-teal-700 text-white border-teal-700"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  Store Pickup
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment("delivery")}
                  className={`rounded-xl py-2 text-xs font-bold border ${
                    fulfillment === "delivery"
                      ? "bg-teal-700 text-white border-teal-700"
                      : "border-slate-200 text-slate-700"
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

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("upi")}
                className={`rounded-xl py-2.5 text-xs font-bold border ${
                  paymentMethod === "upi"
                    ? "bg-teal-700 text-white border-teal-700"
                    : "border-slate-200 text-slate-700"
                }`}
              >
                UPI (Pay after order)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("cash")}
                className={`rounded-xl py-2.5 text-xs font-bold border ${
                  paymentMethod === "cash"
                    ? "bg-teal-700 text-white border-teal-700"
                    : "border-slate-200 text-slate-700"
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
    </div>
  );
}

