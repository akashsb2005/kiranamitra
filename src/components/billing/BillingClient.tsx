"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CloudOff,
  History,
  Minus,
  Plus,
  RefreshCw,
  Scale,
  ScanBarcode,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useBarcodeWedge } from "@/lib/use-barcode-wedge";
import {
  calcGstProfit,
  calcLineTotal,
  calcWeightedAvgCost,
  formatINR,
  formatQty,
  roundMoney,
  roundQty,
  weightFromAmount,
} from "@/lib/money";
import { generateIdempotencyKey } from "@/lib/utils";
import {
  cacheProducts,
  enqueueOfflineBill,
  getCachedProducts,
  getQueuedBills,
  type QueuedBill,
} from "@/lib/offline/db";
import { syncOfflineBills } from "@/lib/offline/sync";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CameraBarcodeScanner } from "@/components/CameraBarcodeScanner";
import { ReceiptPrint, type PrintableReceiptData } from "@/components/billing/ReceiptPrint";
import type { Customer, PaymentMethod, Product, Shop, StockBatch } from "@/types/database";

interface CartItem {
  product: Product;
  qty: number;
  sellPrice: number;
  batchId?: string | null;
}

interface BillingClientProps {
  shop: Shop;
  isWritable: boolean;
  initialProducts: Product[];
  initialCustomers: Customer[];
  initialBatches?: StockBatch[];
}

export function BillingClient({
  shop,
  isWritable,
  initialProducts,
  initialCustomers,
  initialBatches = [],
}: BillingClientProps) {
  const { locale, t } = useI18n();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [customers] = useState<Customer[]>(initialCustomers);
  const [batches] = useState<StockBatch[]>(initialBatches);
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [updatePrices, setUpdatePrices] = useState(false);
  const [discount, setDiscount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [paidInput, setPaidInput] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [notes, setNotes] = useState("");

  const [cameraOpen, setCameraOpen] = useState(false);
  const [looseTarget, setLooseTarget] = useState<Product | null>(null);
  const [looseMode, setLooseMode] = useState<"weight" | "amount">("weight");
  const [looseValue, setLooseValue] = useState("0.5");

  const [queuedBills, setQueuedBills] = useState<QueuedBill[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PrintableReceiptData | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  // Cache catalog into IndexedDB for offline counter billing
  useEffect(() => {
    if (initialProducts.length > 0) {
      cacheProducts(shop.id, initialProducts).catch(() => {});
    } else {
      getCachedProducts(shop.id)
        .then((cached) => {
          if (cached.length > 0) setProducts(cached);
        })
        .catch(() => {});
    }
    getQueuedBills(shop.id).then(setQueuedBills).catch(() => {});
  }, [shop.id, initialProducts]);

  // Auto-sync when connectivity returns
  useEffect(() => {
    const onOnline = () => {
      handleSync();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop.id]);

  async function handleSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await syncOfflineBills(shop.id);
      const remaining = await getQueuedBills(shop.id);
      setQueuedBills(remaining);
      if (res.synced > 0) {
        showToast(`Synced ${res.synced} offline bill(s).`);
      } else if (res.failed > 0) {
        showToast(`${res.failed} bill(s) failed to sync.`);
      }
    } finally {
      setSyncing(false);
    }
  }

  function addProductToCart(p: Product, qtyToAdd?: number) {
    if (p.allow_loose_weight && qtyToAdd === undefined) {
      setLooseTarget(p);
      setLooseMode("weight");
      setLooseValue("0.5");
      return;
    }

    const addQty = qtyToAdd ?? 1;
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.product.id === p.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: roundQty(next[idx].qty + addQty) };
        return next;
      }
      return [...prev, { product: p, qty: roundQty(addQty), sellPrice: Number(p.sell_price) }];
    });
  }

  function handleBarcodeScan(code: string) {
    const clean = code.trim().toLowerCase();
    const match = products.find((p) => p.barcode?.toLowerCase() === clean);
    if (match) {
      addProductToCart(match, match.allow_loose_weight ? undefined : 1);
      showToast(`Added ${match.name}`);
    } else {
      showToast(`Barcode "${code}" not found`);
    }
  }

  useBarcodeWedge({
    enabled: !cameraOpen && !looseTarget && !receipt,
    onScan: handleBarcodeScan,
  });

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 36);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.name_local?.toLowerCase().includes(q) ?? false) ||
          (p.barcode?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 36);
  }, [products, query]);

  const gstInclusive = shop.gst_inclusive ?? true;

  const billTotals = useMemo(() => {
    let sub = 0;
    let gst = 0;
    let profit = 0;
    for (const item of cart) {
      const prodBatches = batches.filter(
        (b) => b.product_id === item.product.id && Number(b.qty_remaining) > 0
      );
      const chosenBatch = item.batchId
        ? prodBatches.find((b) => b.id === item.batchId)
        : null;
      const effBuy = chosenBatch
        ? Number(chosenBatch.unit_cost)
        : prodBatches.length > 0
        ? calcWeightedAvgCost(prodBatches)
        : Number(item.product.buy_price);
      const b = calcGstProfit(
        item.qty,
        item.sellPrice,
        effBuy,
        Number(item.product.gst_rate ?? 0),
        gstInclusive
      );
      sub += b.lineTotal;
      gst += b.gstAmount;
      profit += b.profitAmount;
    }
    return {
      subtotal: roundMoney(sub),
      gstTotal: roundMoney(gst),
      grossProfit: roundMoney(profit),
    };
  }, [cart, gstInclusive, batches]);

  const subtotal = billTotals.subtotal;
  const gstTotal = billTotals.gstTotal;
  const discountAmount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const totalAmount = roundMoney(subtotal - discountAmount);
  const netProfit = roundMoney(billTotals.grossProfit - discountAmount);
  const paidAmount =
    paymentMethod === "udhaar"
      ? 0
      : paymentMethod === "split"
      ? Math.min(totalAmount, Math.max(0, Number(paidInput) || 0))
      : totalAmount;
  const udhaarAmount = roundMoney(totalAmount - paidAmount);

  function confirmLooseAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!looseTarget) return;
    const val = Number(looseValue);
    if (!val || val <= 0) return;

    const computedQty =
      looseMode === "weight"
        ? roundQty(val)
        : weightFromAmount(val, Number(looseTarget.sell_price));

    if (computedQty <= 0) return;
    addProductToCart(looseTarget, computedQty);
    setLooseTarget(null);
  }

  async function handleCheckout() {
    if (cart.length === 0 || !isWritable) return;
    if (udhaarAmount > 0 && !customerId) {
      showToast("Select a customer for Udhaar / Split payment.");
      return;
    }

    const clientBillId = generateIdempotencyKey();
    const billedAt = new Date().toISOString();
    const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;

    const receiptItems = cart.map((i) => {
      const b = calcGstProfit(
        i.qty,
        i.sellPrice,
        Number(i.product.buy_price),
        Number(i.product.gst_rate ?? 0),
        gstInclusive
      );
      return {
        name: i.product.name,
        qty: i.qty,
        unit: i.product.unit,
        unitPrice: i.sellPrice,
        gstRate: Number(i.product.gst_rate ?? 0),
        gstAmount: b.gstAmount,
        lineTotal: b.lineTotal,
      };
    });

    const queuedPayload: QueuedBill = {
      client_bill_id: clientBillId,
      shop_id: shop.id,
      items: cart.map((i) => {
        const b = calcGstProfit(
          i.qty,
          i.sellPrice,
          Number(i.product.buy_price),
          Number(i.product.gst_rate ?? 0),
          gstInclusive
        );
        return {
          product_id: i.product.id,
          batch_id: i.batchId ?? null,
          product_name: i.product.name,
          unit: i.product.unit,
          qty: i.qty,
          unit_sell_price: i.sellPrice,
          update_product_price: updatePrices,
          gst_rate: Number(i.product.gst_rate ?? 0),
          line_total: b.lineTotal,
        };
      }),
      payment_method: paymentMethod,
      paid_amount: paidAmount,
      discount_amount: discountAmount,
      subtotal,
      total_amount: totalAmount,
      customer_id: customerId || null,
      customer_name: selectedCustomer?.name ?? null,
      billed_at: billedAt,
      notes: notes || undefined,
      sync_status: "pending",
      attempts: 0,
    };

    setSubmitting(true);
    try {
      let billNumber = `OFF-${clientBillId.slice(0, 6).toUpperCase()}`;
      let offlinePending = false;

      if (navigator.onLine) {
        const res = await fetch("/api/billing/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shop_id: shop.id,
            client_bill_id: clientBillId,
            items: cart.map((i) => ({
              product_id: i.product.id,
              batch_id: i.batchId ?? null,
              qty: i.qty,
              unit_sell_price: i.sellPrice,
              update_product_price: updatePrices,
            })),
            payment_method: paymentMethod,
            paid_amount: paidAmount,
            discount_amount: discountAmount,
            customer_id: customerId || null,
            offline_created: false,
            billed_at: billedAt,
            notes,
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as { bill: { bill_number: string } };
          billNumber = data.bill.bill_number;
        } else {
          // Only queue offline on network/5xx errors; surface validation errors
          if (res.status >= 500) {
            await enqueueOfflineBill(queuedPayload);
            offlinePending = true;
            setQueuedBills(await getQueuedBills(shop.id));
          } else {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || "Could not create bill");
          }
        }
      } else {
        await enqueueOfflineBill(queuedPayload);
        offlinePending = true;
        setQueuedBills(await getQueuedBills(shop.id));
      }

      // Update local stock (& sell price if toggled) immediately
      setProducts((prev) =>
        prev.map((p) => {
          const hit = cart.find((c) => c.product.id === p.id);
          return hit
            ? {
                ...p,
                stock_qty: roundQty(Number(p.stock_qty) - hit.qty),
                sell_price: updatePrices ? hit.sellPrice : p.sell_price,
              }
            : p;
        })
      );

      setReceipt({
        shopName: shop.name,
        shopAddress: shop.address,
        shopPhone: shop.phone,
        gstin: shop.gstin,
        footer: shop.receipt_footer,
        billNumber,
        billedAt,
        paymentMethod,
        subtotal,
        discountAmount,
        gstTotal,
        gstInclusive,
        totalAmount,
        paidAmount,
        udhaarAmount,
        customerName: selectedCustomer?.name,
        customerPhone: selectedCustomer?.phone,
        offlinePending,
        items: receiptItems,
      });

      setCart([]);
      setDiscount("");
      setPaidInput("");
      setNotes("");
      setPaymentMethod("cash");
      setCustomerId("");
    } catch (err) {
      // Fallback: if fetch threw a network error, queue offline
      if (err instanceof TypeError) {
        await enqueueOfflineBill(queuedPayload);
        setQueuedBills(await getQueuedBills(shop.id));
        showToast("Saved offline — will sync when online.");
        setCart([]);
      } else {
        showToast(err instanceof Error ? err.message : "Billing error");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-4 right-4 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg no-print">
          {toast}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap no-print">
        <h2 className="text-xl font-extrabold text-slate-900">{t("billing.title")}</h2>
        <div className="flex items-center gap-2">
          <Link
            href="/billing/history"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[36px]"
          >
            <History className="h-3.5 w-3.5" /> History
          </Link>
          {queuedBills.length > 0 && (
            <Button variant="secondary" size="sm" onClick={handleSync} disabled={syncing}>
              {syncing ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <CloudOff className="h-4 w-4" />
              )}
              <span>{queuedBills.length} offline · Sync</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px] no-print">
        {/* Left: Product search + quick tap grid */}
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("products.searchPlaceholder")}
                className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm min-h-[44px]"
              />
            </div>
            <Button variant="outline" onClick={() => setCameraOpen(true)}>
              <ScanBarcode className="h-5 w-5 text-teal-700" />
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filteredProducts.map((p) => {
              const displayName = locale === "kn" && p.name_local ? p.name_local : p.name;
              const negative = Number(p.stock_qty) <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProductToCart(p)}
                  className="flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-teal-600 active:scale-[0.98] transition min-h-[82px]"
                >
                  <div className="flex w-full items-start justify-between gap-1">
                    <span className="line-clamp-2 text-xs font-bold text-slate-900">
                      {displayName}
                    </span>
                    {p.allow_loose_weight && (
                      <Scale className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    )}
                  </div>
                  <div className="mt-auto pt-2 flex w-full items-baseline justify-between">
                    <span className="text-sm font-extrabold text-teal-800">
                      {formatINR(Number(p.sell_price))}
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        negative ? "text-red-600" : "text-slate-400"
                      }`}
                    >
                      {formatQty(Number(p.stock_qty), p.unit)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Bill Cart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col h-fit lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShoppingCart className="h-4 w-4 text-teal-700" />
              <span>{t("billing.currentBill")} ({cart.length})</span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-red-600"
              >
                Clear
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">{t("billing.emptyCart")}</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto my-2">
              {cart.map((item) => {
                const line = calcGstProfit(
                  item.qty,
                  item.sellPrice,
                  Number(item.product.buy_price),
                  Number(item.product.gst_rate ?? 0),
                  gstInclusive
                );
                return (
                <div key={item.product.id} className="py-2.5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {item.product.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-500">₹</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          aria-label={`Sell price for ${item.product.name}`}
                          value={item.sellPrice}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setCart((prev) =>
                              prev.map((c) =>
                                c.product.id === item.product.id
                                  ? { ...c, sellPrice: val }
                                  : c
                              )
                            );
                          }}
                          className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-[11px] font-bold text-slate-800"
                        />
                        <span className="text-[10px] text-slate-400">
                          / {item.product.unit}
                          {Number(item.product.gst_rate ?? 0) > 0
                            ? ` · GST ${item.product.gst_rate}%`
                            : ""}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((c) =>
                                c.product.id === item.product.id
                                  ? { ...c, qty: roundQty(c.qty - (c.product.allow_loose_weight ? 0.25 : 1)) }
                                  : c
                              )
                              .filter((c) => c.qty > 0)
                          )
                        }
                        className="rounded-lg border border-slate-200 p-1.5"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[40px] text-center text-xs font-bold">
                        {formatQty(item.qty)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((c) =>
                              c.product.id === item.product.id
                                ? { ...c, qty: roundQty(c.qty + (c.product.allow_loose_weight ? 0.25 : 1)) }
                                : c
                            )
                          )
                        }
                        className="rounded-lg border border-slate-200 p-1.5"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) => prev.filter((c) => c.product.id !== item.product.id))
                        }
                        className="ml-0.5 text-red-500 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="min-w-[54px] text-right text-xs font-bold text-slate-900">
                      {formatINR(line.lineTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[10px] text-emerald-700 font-semibold px-0.5">
                    <span>
                      Profit: {formatINR(line.profitAmount)}
                    </span>
                    {line.gstAmount > 0 && (
                      <span className="text-slate-500">
                        GST: {formatINR(line.gstAmount)}
                      </span>
                    )}
                  </div>
                  {(() => {
                    const prodBatches = batches.filter(
                      (b) => b.product_id === item.product.id && Number(b.qty_remaining) > 0
                    );
                    if (prodBatches.length <= 1) return null;
                    return (
                      <select
                        value={item.batchId ?? ""}
                        onChange={(e) => {
                          const bid = e.target.value || null;
                          const chosen = prodBatches.find((b) => b.id === bid);
                          setCart((prev) =>
                            prev.map((c) =>
                              c.product.id === item.product.id
                                ? {
                                    ...c,
                                    batchId: bid,
                                    sellPrice:
                                      chosen && chosen.batch_sell_price !== null && chosen.batch_sell_price !== undefined
                                        ? Number(chosen.batch_sell_price)
                                        : c.sellPrice,
                                  }
                                : c
                            )
                          );
                        }}
                        className="w-full rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-900"
                      >
                        <option value="">
                          Auto FIFO ({prodBatches.length} price lots)
                        </option>
                        {prodBatches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.batch_label || b.batch_no || b.created_at.slice(0, 10)} · Buy{" "}
                            {formatINR(Number(b.unit_cost))} / Sell{" "}
                            {formatINR(Number(b.batch_sell_price ?? item.product.sell_price))} (
                            {formatQty(Number(b.qty_remaining), item.product.unit)})
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>
                );
              })}
            </div>
          )}

          {/* Totals & Payment */}
          <div className="border-t border-slate-200 pt-3 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>{t("billing.subtotal")}</span>
              <span className="font-semibold">{formatINR(subtotal)}</span>
            </div>
            {gstTotal > 0 && (
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>GST ({gstInclusive ? "incl." : "added"})</span>
                <span className="font-semibold">{formatINR(gstTotal)}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-600">{t("billing.discount")}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="0"
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right text-xs"
              />
            </div>
            <div className="flex items-center justify-between text-base font-extrabold text-slate-900">
              <span>{t("billing.total")}</span>
              <span>{formatINR(totalAmount)}</span>
            </div>
            {cart.length > 0 && (
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-bold text-emerald-800">
                <span>Est. Bill Profit (internal)</span>
                <span>{formatINR(netProfit)}</span>
              </div>
            )}
            <label className="flex items-center gap-2 text-[11px] text-slate-600">
              <input
                type="checkbox"
                checked={updatePrices}
                onChange={(e) => setUpdatePrices(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700"
              />
              <span>Save edited selling prices to products</span>
            </label>

            <div className="grid grid-cols-4 gap-1.5">
              {(["cash", "upi", "udhaar", "split"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`rounded-lg py-2 text-[11px] font-bold uppercase border ${
                    paymentMethod === m
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {paymentMethod === "split" && (
              <Input
                label="Paid now (₹)"
                type="number"
                min="0"
                max={totalAmount}
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                hint={`Udhaar balance added: ${formatINR(udhaarAmount)}`}
              />
            )}

            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs min-h-[42px]"
            >
              <option value="">
                {paymentMethod === "udhaar" || paymentMethod === "split"
                  ? "Select customer for Udhaar (required)..."
                  : "Link customer (optional — saves to Customer Portal)"}
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                  {c.username ? ` · @${c.username}` : ""} · Due{" "}
                  {formatINR(Number(c.udhaar_balance))}
                </option>
              ))}
            </select>

            <Button
              size="lg"
              className="w-full"
              disabled={cart.length === 0 || submitting || !isWritable}
              onClick={handleCheckout}
            >
              {submitting ? t("common.loading") : `${t("billing.completeBill")} · ${formatINR(totalAmount)}`}
            </Button>
          </div>
        </div>
      </div>

      {/* Loose-weight / By-rupees Modal */}
      {looseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={confirmLooseAdd}
            className="w-full max-w-xs rounded-2xl bg-white p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{looseTarget.name}</h3>
                <p className="text-xs text-slate-500">
                  {formatINR(Number(looseTarget.sell_price))} / {looseTarget.unit}
                </p>
              </div>
              <button type="button" onClick={() => setLooseTarget(null)}>
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setLooseMode("weight");
                  setLooseValue("0.5");
                }}
                className={`rounded-lg py-2 text-xs font-bold border ${
                  looseMode === "weight"
                    ? "bg-teal-700 text-white border-teal-700"
                    : "border-slate-200 text-slate-700"
                }`}
              >
                By {looseTarget.unit}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLooseMode("amount");
                  setLooseValue("50");
                }}
                className={`rounded-lg py-2 text-xs font-bold border ${
                  looseMode === "amount"
                    ? "bg-teal-700 text-white border-teal-700"
                    : "border-slate-200 text-slate-700"
                }`}
              >
                By ₹ Amount
              </button>
            </div>

            <Input
              label={looseMode === "weight" ? `Weight (${looseTarget.unit})` : "Amount (₹)"}
              type="number"
              step="any"
              min="0.001"
              required
              autoFocus
              value={looseValue}
              onChange={(e) => setLooseValue(e.target.value)}
            />

            <p className="text-xs font-semibold text-teal-800 bg-teal-50 rounded-lg px-3 py-2">
              {looseMode === "weight"
                ? `Price: ${formatINR(calcLineTotal(Number(looseValue) || 0, Number(looseTarget.sell_price)))}`
                : `Weight: ${formatQty(weightFromAmount(Number(looseValue) || 0, Number(looseTarget.sell_price)), looseTarget.unit)}`}
            </p>

            <Button type="submit" className="w-full">
              Add to Bill
            </Button>
          </form>
        </div>
      )}

      {cameraOpen && (
        <CameraBarcodeScanner
          onDetected={(code) => {
            setCameraOpen(false);
            handleBarcodeScan(code);
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}

      {receipt && <ReceiptPrint receipt={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

