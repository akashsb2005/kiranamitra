"use client";

import React, { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, PackageMinus, ScanBarcode } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { calcGstProfit, calcWeightedAvgCost, formatINR, formatQty } from "@/lib/money";
import { stockOutSchema } from "@/lib/validation/phase2-to-5";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Customer, Product, StockBatch } from "@/types/database";

interface StockOutPanelProps {
  shopId: string;
  isWritable: boolean;
  products: Product[];
  customers: Customer[];
  batches: StockBatch[];
  gstInclusive: boolean;
  onOpenCamera: () => void;
  selectedProductId: string;
  onSelectProductId: (id: string) => void;
  onCompleted: (productId: string, newStock: number, batchId: string | null, qtyUsed: number) => void;
}

const REASONS = [
  { id: "walk_in_sale", label: "Walk-in sale (customer without smartphone)" },
  { id: "damaged", label: "Damaged / Broken" },
  { id: "expired", label: "Expired / Spoiled" },
  { id: "internal_use", label: "Shop / Family internal use" },
  { id: "return_to_supplier", label: "Returned to supplier" },
  { id: "other", label: "Other stock out" },
] as const;

export function StockOutPanel({
  shopId,
  isWritable,
  products,
  customers,
  batches,
  gstInclusive,
  onOpenCamera,
  selectedProductId,
  onSelectProductId,
  onCompleted,
}: StockOutPanelProps) {
  const [reason, setReason] = useState<(typeof REASONS)[number]["id"]>("walk_in_sale");
  const [qty, setQty] = useState("1");
  const [batchId, setBatchId] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "udhaar" | "none">("cash");
  const [customerId, setCustomerId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const productBatches = useMemo(
    () =>
      batches.filter(
        (b) => b.product_id === selectedProductId && Number(b.qty_remaining) > 0
      ),
    [batches, selectedProductId]
  );

  const chosenBatch = useMemo(
    () => productBatches.find((b) => b.id === batchId) ?? null,
    [productBatches, batchId]
  );

  const effectiveCost = chosenBatch
    ? Number(chosenBatch.unit_cost)
    : productBatches.length > 0
    ? calcWeightedAvgCost(productBatches)
    : Number(selectedProduct?.buy_price ?? 0);

  const effectiveSell =
    sellPrice.trim() !== ""
      ? Number(sellPrice)
      : Number(chosenBatch?.batch_sell_price ?? selectedProduct?.sell_price ?? 0);

  const isSale = reason === "walk_in_sale" && paymentMode !== "none";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = stockOutSchema.safeParse({
      product_id: selectedProductId,
      qty,
      reason,
      batch_id: batchId || null,
      unit_sell_price: sellPrice.trim() === "" ? null : Number(sellPrice),
      payment_mode: reason === "walk_in_sale" ? paymentMode : "none",
      customer_id: customerId || null,
      note,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check all fields.");
      return;
    }

    if (parsed.data.reason === "walk_in_sale" && parsed.data.payment_mode === "udhaar" && !parsed.data.customer_id) {
      setError("Select a customer when recording a walk-in Udhaar sale.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error: rpcErr } = await supabase.rpc("record_stock_out", {
        p_shop_id: shopId,
        p_product_id: parsed.data.product_id,
        p_qty: parsed.data.qty,
        p_reason: parsed.data.reason,
        p_batch_id: parsed.data.batch_id || null,
        p_unit_sell_price: parsed.data.unit_sell_price ?? null,
        p_payment_mode: parsed.data.payment_mode,
        p_customer_id: parsed.data.customer_id || null,
        p_note: parsed.data.note || null,
      });
      if (rpcErr) throw rpcErr;

      const res = data as {
        stock_after: number;
        bill_number?: string | null;
        total_amount?: number;
        profit_amount?: number;
      };

      onCompleted(
        parsed.data.product_id,
        Number(res.stock_after),
        parsed.data.batch_id || null,
        parsed.data.qty
      );

      setSuccess(
        res.bill_number
          ? `Stock updated! Recorded ${res.bill_number} (${formatINR(Number(res.total_amount ?? 0))}, profit ${formatINR(Number(res.profit_amount ?? 0))}). New stock: ${formatQty(Number(res.stock_after), selectedProduct?.unit)}`
          : `Outgoing stock recorded! New stock: ${formatQty(Number(res.stock_after), selectedProduct?.unit)}`
      );
      setQty("1");
      setNote("");
      setBatchId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record outgoing stock");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="card-3d rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
        <p className="text-xs font-semibold text-amber-950">
          Use this for walk-in customers without a smartphone, damaged items, or manual stock-out.
        </p>
        <Button size="sm" variant="outline" onClick={onOpenCamera} className="shrink-0">
          <ScanBarcode className="h-4 w-4 text-teal-700" /> Scan
        </Button>
      </div>

      {error && (
        <div className="flex gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex gap-2 rounded-xl bg-teal-50 border border-teal-200 p-3 text-xs font-medium text-teal-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Product</label>
        <select
          value={selectedProductId}
          required
          onChange={(e) => {
            const id = e.target.value;
            onSelectProductId(id);
            setBatchId("");
            const p = products.find((item) => item.id === id);
            setSellPrice(p ? String(p.sell_price) : "");
          }}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
        >
          <option value="">Select product...</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({formatQty(Number(p.stock_qty), p.unit)} left)
            </option>
          ))}
        </select>
      </div>

      {/* Price Lot / Batch Picker (resolves same product with different purchase prices!) */}
      {selectedProduct && productBatches.length > 0 && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-1.5">
          <label className="block text-xs font-bold text-indigo-950">
            Select Price Lot / Batch ({productBatches.length} active lot
            {productBatches.length > 1 ? "s" : ""})
          </label>
          <select
            value={batchId}
            onChange={(e) => {
              const id = e.target.value;
              setBatchId(id);
              const b = productBatches.find((x) => x.id === id);
              if (b && b.batch_sell_price !== null && b.batch_sell_price !== undefined) {
                setSellPrice(String(b.batch_sell_price));
              }
            }}
            className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs min-h-[40px]"
          >
            <option value="">
              Auto (FIFO — oldest/soonest expiry first · Avg Buy {formatINR(calcWeightedAvgCost(productBatches))})
            </option>
            {productBatches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batch_label || b.batch_no || `Lot ${b.created_at.slice(0, 10)}`} — Buy{" "}
                {formatINR(Number(b.unit_cost))} · Sell{" "}
                {formatINR(Number(b.batch_sell_price ?? selectedProduct.sell_price))} (
                {formatQty(Number(b.qty_remaining), selectedProduct.unit)} left)
                {b.expiry_date ? ` · Exp ${b.expiry_date}` : ""}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Reason</label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as (typeof REASONS)[number]["id"])}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm min-h-[44px]"
          >
            {REASONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <Input
          label={`Quantity out${selectedProduct ? ` (${selectedProduct.unit})` : ""}`}
          type="number"
          step="any"
          min="0.001"
          required
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
      </div>

      {reason === "walk_in_sale" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Sell price / unit (₹)"
            type="number"
            step="0.01"
            min="0"
            value={sellPrice}
            onChange={(e) => setSellPrice(e.target.value)}
            placeholder={selectedProduct ? String(selectedProduct.sell_price) : "0"}
          />
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Payment Status
            </label>
            <select
              value={paymentMode}
              onChange={(e) =>
                setPaymentMode(e.target.value as "cash" | "upi" | "udhaar" | "none")
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm min-h-[44px]"
            >
              <option value="cash">Paid (Cash)</option>
              <option value="upi">Paid (UPI)</option>
              <option value="udhaar">Udhaar (Balance Due)</option>
              <option value="none">Stock-out only (no bill)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Customer {paymentMode === "udhaar" ? "(Required)" : "(Optional)"}
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm min-h-[44px]"
            >
              <option value="">Walk-in (anonymous)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone}) · Due {formatINR(Number(c.udhaar_balance))}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {selectedProduct && isSale && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-900">
          {(() => {
            const b = calcGstProfit(
              Number(qty) || 0,
              effectiveSell,
              effectiveCost,
              Number(selectedProduct.gst_rate ?? 0),
              gstInclusive
            );
            return `Bill Total: ${formatINR(b.lineTotal)} · Cost (lot): ${formatINR(b.lineCost)} · Est. Profit: ${formatINR(b.profitAmount)}`;
          })()}
        </div>
      )}

      <Input
        label="Notes (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="e.g. Regular walk-in customer, 2 bags loose"
      />

      <Button
        type="submit"
        variant="secondary"
        size="lg"
        className="w-full"
        disabled={busy || !isWritable}
      >
        <PackageMinus className="h-5 w-5" />
        <span>{busy ? "Recording..." : "Record Outgoing Stock"}</span>
      </Button>
    </form>
  );
}
