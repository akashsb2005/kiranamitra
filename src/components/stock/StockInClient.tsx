"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  PackagePlus,
  Plus,
  ScanBarcode,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/provider";
import { useBarcodeWedge } from "@/lib/use-barcode-wedge";
import { stockInSchema, supplierSchema } from "@/lib/validation/schemas";
import { calcGstProfit, formatINR, formatQty, GST_RATES } from "@/lib/money";
import { daysUntilExpiry, generateIdempotencyKey } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CameraBarcodeScanner } from "@/components/CameraBarcodeScanner";
import { StockOutPanel } from "@/components/stock/StockOutPanel";
import type { Customer, Product, StockBatch, StockMovement, Supplier } from "@/types/database";

interface StockInClientProps {
  shopId: string;
  gstInclusive: boolean;
  isWritable: boolean;
  initialProducts: Product[];
  initialSuppliers: Supplier[];
  initialCustomers: Customer[];
  initialBatches: StockBatch[];
  initialMovements: StockMovement[];
}

export function StockInClient({
  shopId,
  gstInclusive,
  isWritable,
  initialProducts,
  initialSuppliers,
  initialCustomers,
  initialBatches,
  initialMovements,
}: StockInClientProps) {
  const { locale, t } = useI18n();
  const [mode, setMode] = useState<"in" | "out">("in");
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers);
  const [batches, setBatches] = useState<StockBatch[]>(initialBatches);
  const [movements, setMovements] = useState<StockMovement[]>(initialMovements);

  const [productId, setProductId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [qty, setQty] = useState("1");
  const [unitCost, setUnitCost] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [gstRate, setGstRate] = useState("");
  const [batchNo, setBatchNo] = useState("");
  const [batchLabel, setBatchLabel] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [updateBuyPrice, setUpdateBuyPrice] = useState(true);
  const [requestKey, setRequestKey] = useState(() => generateIdempotencyKey());

  const [cameraOpen, setCameraOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [lastBarcodeMiss, setLastBarcodeMiss] = useState<string | null>(null);

  // Quick add supplier
  const [showNewSupplier, setShowNewSupplier] = useState(false);
  const [newSupName, setNewSupName] = useState("");
  const [newSupPhone, setNewSupPhone] = useState("");

  // Tabs
  const [tab, setTab] = useState<"history" | "expiry" | "movements">("history");

  function handleBarcodeMatch(code: string) {
    setError(null);
    setSuccess(null);
    const cleaned = code.trim();
    const matched = products.find(
      (p) => p.barcode && p.barcode.toLowerCase() === cleaned.toLowerCase()
    );
    if (matched) {
      setLastBarcodeMiss(null);
      setProductId(matched.id);
      setUnitCost(String(matched.buy_price));
      setSellPrice(String(matched.sell_price));
      setGstRate(String(matched.gst_rate ?? 0));
      setSuccess(`Selected: ${matched.name}`);
    } else {
      setLastBarcodeMiss(cleaned);
    }
  }

  // USB / Bluetooth HID scanner listener
  useBarcodeWedge({
    enabled: !cameraOpen && !showNewSupplier,
    onScan: handleBarcodeMatch,
  });

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId]
  );

  const expiringBatches = useMemo(
    () =>
      batches
        .filter((b) => b.expiry_date && Number(b.qty_remaining) > 0)
        .sort((a, b) => (a.expiry_date ?? "").localeCompare(b.expiry_date ?? "")),
    [batches]
  );

  async function handleCreateSupplier() {
    setError(null);
    const parsed = supplierSchema.safeParse({ name: newSupName, phone: newSupPhone });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Invalid supplier");
      return;
    }
    const supabase = createClient();
    const { data, error: supErr } = await supabase
      .from("suppliers")
      .insert({
        shop_id: shopId,
        name: parsed.data.name,
        phone: parsed.data.phone || null,
      })
      .select("*")
      .single();
    if (supErr) {
      setError(supErr.message);
      return;
    }
    const created = data as Supplier;
    setSuppliers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    setSupplierId(created.id);
    setShowNewSupplier(false);
    setNewSupName("");
    setNewSupPhone("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = stockInSchema.safeParse({
      product_id: productId,
      supplier_id: supplierId || null,
      qty,
      unit_cost: unitCost === "" ? selectedProduct?.buy_price ?? 0 : unitCost,
      sell_price: sellPrice.trim() === "" ? null : Number(sellPrice),
      gst_rate: gstRate.trim() === "" ? null : Number(gstRate),
      batch_no: batchNo,
      expiry_date: expiryDate,
      notes,
      update_buy_price: updateBuyPrice,
      client_request_id: requestKey,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check the stock-in form.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error: rpcErr } = await supabase.rpc("record_stock_in", {
        p_shop_id: shopId,
        p_product_id: parsed.data.product_id,
        p_qty: parsed.data.qty,
        p_unit_cost: parsed.data.unit_cost,
        p_supplier_id: parsed.data.supplier_id || null,
        p_batch_no: parsed.data.batch_no || null,
        p_expiry_date: parsed.data.expiry_date || null,
        p_notes: parsed.data.notes || null,
        p_update_buy_price: parsed.data.update_buy_price,
        p_client_request_id: parsed.data.client_request_id,
        p_sell_price: parsed.data.sell_price ?? null,
        p_gst_rate: parsed.data.gst_rate ?? null,
        p_batch_label: batchLabel.trim() || null,
      });

      if (rpcErr) throw rpcErr;

      const result = data as { batch_id: string; stock_after: number };
      const prod = products.find((p) => p.id === parsed.data.product_id);
      const sup = suppliers.find((s) => s.id === parsed.data.supplier_id);

      setProducts((prev) =>
        prev.map((p) =>
          p.id === parsed.data.product_id
            ? {
                ...p,
                stock_qty: Number(result.stock_after),
                buy_price: parsed.data.update_buy_price
                  ? parsed.data.unit_cost
                  : p.buy_price,
                sell_price:
                  parsed.data.sell_price !== null && parsed.data.sell_price !== undefined
                    ? parsed.data.sell_price
                    : p.sell_price,
                gst_rate:
                  parsed.data.gst_rate !== null && parsed.data.gst_rate !== undefined
                    ? parsed.data.gst_rate
                    : p.gst_rate,
              }
            : p
        )
      );

      setBatches((prev) => [
        {
          id: result.batch_id,
          shop_id: shopId,
          product_id: parsed.data.product_id,
          supplier_id: parsed.data.supplier_id || null,
          batch_no: parsed.data.batch_no || null,
          qty_received: parsed.data.qty,
          qty_remaining: parsed.data.qty,
          unit_cost: parsed.data.unit_cost,
          expiry_date: parsed.data.expiry_date || null,
          notes: parsed.data.notes || null,
          client_request_id: requestKey,
          received_by: null,
          created_at: new Date().toISOString(),
          product: prod
            ? {
                id: prod.id,
                name: prod.name,
                name_local: prod.name_local,
                unit: prod.unit,
                barcode: prod.barcode,
              }
            : undefined,
          supplier: sup ? { id: sup.id, name: sup.name } : undefined,
        },
        ...prev,
      ]);

      setMovements((prev) => [
        {
          id: `local-${result.batch_id}`,
          shop_id: shopId,
          product_id: parsed.data.product_id,
          batch_id: result.batch_id,
          movement_type: "stock_in",
          qty_change: parsed.data.qty,
          stock_after: Number(result.stock_after),
          unit_cost: parsed.data.unit_cost,
          ref_type: "stock_batch",
          ref_id: result.batch_id,
          note: parsed.data.notes || null,
          created_by: null,
          created_at: new Date().toISOString(),
          product: prod ? { id: prod.id, name: prod.name, unit: prod.unit } : undefined,
        },
        ...prev,
      ]);

      setSuccess(
        t("stockIn.success", {
          stock: formatQty(Number(result.stock_after), prod?.unit),
        })
      );
      setQty("1");
      setBatchNo("");
      setBatchLabel("");
      setExpiryDate("");
      setNotes("");
      setRequestKey(generateIdempotencyKey());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record stock-in");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Stock In / Out</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Track multi-price batches on incoming stock, and walk-in / no-phone sales on outgoing stock.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setMode("in")}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              mode === "in" ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            + Stock In
          </button>
          <button
            type="button"
            onClick={() => setMode("out")}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              mode === "out" ? "bg-amber-500 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            − Stock Out (Walk-In)
          </button>
        </div>
      </div>

      {/* Scanner status strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-3.5">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-teal-900">
          <ScanBarcode className="h-5 w-5 text-teal-700 shrink-0" />
          <span>{t("stockIn.scanHint")}</span>
        </div>
        <Button size="sm" onClick={() => setCameraOpen(true)}>
          <ScanBarcode className="h-4 w-4" />
          <span>{t("stockIn.cameraScan")}</span>
        </Button>
      </div>

      {lastBarcodeMiss && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-medium text-amber-900">
          <span>{t("stockIn.notFoundBarcode", { barcode: lastBarcodeMiss })}</span>
          <Link
            href="/products?new=1"
            className="shrink-0 font-bold text-teal-700 underline"
          >
            {t("products.addProduct")}
          </Link>
        </div>
      )}

      {mode === "out" ? (
        <StockOutPanel
          shopId={shopId}
          isWritable={isWritable}
          products={products}
          customers={initialCustomers}
          batches={batches}
          gstInclusive={gstInclusive}
          onOpenCamera={() => setCameraOpen(true)}
          selectedProductId={productId}
          onSelectProductId={setProductId}
          onCompleted={(pid, newStock, usedBatchId, qtyUsed) => {
            setProducts((prev) =>
              prev.map((p) => (p.id === pid ? { ...p, stock_qty: newStock } : p))
            );
            if (usedBatchId) {
              setBatches((prev) =>
                prev.map((b) =>
                  b.id === usedBatchId
                    ? { ...b, qty_remaining: Math.max(0, Number(b.qty_remaining) - qtyUsed) }
                    : b
                )
              );
            }
          }}
        />
      ) : (
      /* Stock-in Form */
      <form
        onSubmit={handleSubmit}
        className="card-3d rounded-2xl p-4 sm:p-5 space-y-4"
      >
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
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {t("stockIn.product")}
          </label>
          <select
            value={productId}
            onChange={(e) => {
              const id = e.target.value;
              setProductId(id);
              const p = products.find((item) => item.id === id);
              if (p) {
                setUnitCost(String(p.buy_price));
                setSellPrice(String(p.sell_price));
                setGstRate(String(p.gst_rate ?? 0));
              }
            }}
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
          >
            <option value="">{t("stockIn.selectProduct")}</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {locale === "kn" && p.name_local ? p.name_local : p.name} (
                {formatQty(Number(p.stock_qty), p.unit)})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">
              {t("stockIn.supplier")}
            </label>
            <button
              type="button"
              onClick={() => setShowNewSupplier((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("stockIn.addSupplier")}
            </button>
          </div>

          {showNewSupplier && (
            <div className="grid gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 sm:grid-cols-3">
              <input
                value={newSupName}
                onChange={(e) => setNewSupName(e.target.value)}
                placeholder={t("stockIn.supplierName")}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs min-h-[40px]"
              />
              <input
                value={newSupPhone}
                onChange={(e) => setNewSupPhone(e.target.value)}
                placeholder={t("stockIn.supplierPhone")}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs min-h-[40px]"
              />
              <Button size="sm" onClick={handleCreateSupplier} disabled={!isWritable}>
                {t("common.save")}
              </Button>
            </div>
          )}

          <select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
          >
            <option value="">{t("stockIn.selectSupplier")}</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Input
            label={`${t("stockIn.quantity")}${selectedProduct ? ` (${selectedProduct.unit})` : ""}`}
            type="number"
            step="any"
            min="0.001"
            required
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          <Input
            label={t("stockIn.unitCost")}
            type="number"
            step="0.01"
            min="0"
            required
            value={unitCost}
            onChange={(e) => setUnitCost(e.target.value)}
          />
          <Input
            label="Sell price (₹)"
            type="number"
            step="0.01"
            min="0"
            value={sellPrice}
            onChange={(e) => setSellPrice(e.target.value)}
            placeholder="Update sell ₹"
          />
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              GST %
            </label>
            <select
              value={gstRate}
              onChange={(e) => setGstRate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm min-h-[44px]"
            >
              <option value="">Keep</option>
              {GST_RATES.map((r) => (
                <option key={r} value={String(r)}>
                  {r}%
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedProduct && Number(sellPrice || selectedProduct.sell_price) > 0 && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-900">
            {(() => {
              const sp = Number(sellPrice || selectedProduct.sell_price) || 0;
              const bp = Number(unitCost || selectedProduct.buy_price) || 0;
              const gr = Number(gstRate !== "" ? gstRate : selectedProduct.gst_rate ?? 0) || 0;
              const b = calcGstProfit(1, sp, bp, gr, true);
              const totalExpProfit = calcGstProfit(Number(qty) || 0, sp, bp, gr, true).profitAmount;
              return `Profit / ${selectedProduct.unit}: ${formatINR(b.profitAmount)} · Total expected profit on batch: ${formatINR(totalExpProfit)}`;
            })()}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Lot / Price Label (optional)"
            value={batchLabel}
            onChange={(e) => setBatchLabel(e.target.value)}
            placeholder="e.g. Old ₹48 Rice Lot / Festival Lot"
          />
          <Input
            label={`${t("stockIn.batchNo")} (${t("common.optional")})`}
            value={batchNo}
            onChange={(e) => setBatchNo(e.target.value)}
            placeholder="B-2026-12"
          />
          <Input
            label={`${t("stockIn.expiryDate")} (${t("common.optional")})`}
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
          />
        </div>

        <Input
          label={`${t("stockIn.notes")} (${t("common.optional")})`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Invoice #..."
        />

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={updateBuyPrice}
            onChange={(e) => setUpdateBuyPrice(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-700"
          />
          <span>{t("stockIn.updateBuyPrice")}</span>
        </label>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting || !isWritable}
        >
          <PackagePlus className="h-5 w-5" />
          <span>{submitting ? t("common.loading") : t("stockIn.submit")}</span>
        </Button>
      </form>
      )}

      {/* Tabs: Recent Entries / Expiring / Movement Log */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex border-b border-slate-200">
          {(
            [
              ["history", t("stockIn.recentHistory")],
              ["expiry", `${t("stockIn.expiryAlerts")} (${expiringBatches.length})`],
              ["movements", t("stockIn.movements")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex-1 py-3 px-2 text-xs font-bold border-b-2 transition ${
                tab === key
                  ? "border-teal-700 text-teal-800 bg-teal-50/40"
                  : "border-transparent text-slate-500"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="divide-y divide-slate-100">
          {tab === "history" &&
            (batches.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                {t("dashboard.noRecentBatches")}
              </p>
            ) : (
              batches.map((b) => (
                <div key={b.id} className="flex items-center justify-between px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {b.product?.name ?? "Product"}
                    </p>
                    <p className="text-slate-500">
                      +{formatQty(Number(b.qty_received), b.product?.unit)} ·{" "}
                      {formatINR(Number(b.unit_cost))}
                      {b.supplier?.name ? ` · ${b.supplier.name}` : ""}
                    </p>
                  </div>
                  <span className="text-slate-400 shrink-0">
                    {new Date(b.created_at).toLocaleDateString("en-IN")}
                  </span>
                </div>
              ))
            ))}

          {tab === "expiry" &&
            (expiringBatches.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No batches with expiry dates.</p>
            ) : (
              expiringBatches.map((b) => {
                const days = daysUntilExpiry(b.expiry_date);
                return (
                  <div key={b.id} className="flex items-center justify-between px-4 py-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <CalendarClock
                        className={`h-4 w-4 shrink-0 ${
                          days !== null && days <= 0
                            ? "text-red-600"
                            : days !== null && days <= 30
                            ? "text-amber-600"
                            : "text-slate-400"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {b.product?.name ?? "Product"}
                        </p>
                        <p className="text-slate-500">
                          Remaining: {formatQty(Number(b.qty_remaining), b.product?.unit)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold shrink-0 ${
                        days !== null && days <= 0
                          ? "bg-red-100 text-red-700"
                          : days !== null && days <= 30
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {b.expiry_date}
                    </span>
                  </div>
                );
              })
            ))}

          {tab === "movements" &&
            (movements.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No movements yet.</p>
            ) : (
              movements.map((m) => (
                <div key={m.id} className="flex items-center justify-between px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {m.product?.name ?? "Product"}
                    </p>
                    <p className="text-slate-500">
                      {m.movement_type} {m.note ? `· ${m.note}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-bold ${
                        Number(m.qty_change) >= 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {Number(m.qty_change) >= 0 ? "+" : ""}
                      {formatQty(Number(m.qty_change), m.product?.unit)}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      → {formatQty(Number(m.stock_after), m.product?.unit)}
                    </p>
                  </div>
                </div>
              ))
            ))}
        </div>
      </div>

      {cameraOpen && (
        <CameraBarcodeScanner
          onDetected={(code) => {
            setCameraOpen(false);
            handleBarcodeMatch(code);
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </div>
  );
}

