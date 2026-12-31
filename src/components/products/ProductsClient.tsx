"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Edit2,
  ImagePlus,
  Package,
  PackagePlus,
  Plus,
  Receipt,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/provider";
import { useBarcodeWedge } from "@/lib/use-barcode-wedge";
import { compressProductImage } from "@/lib/image-compress";
import {
  calcGstProfit,
  calcProfitMarginPercent,
  formatINR,
  formatQty,
  GST_RATES,
  isLowStock,
} from "@/lib/money";
import { productSchema, stockAdjustSchema } from "@/lib/validation/schemas";
import { UNIT_LABELS, getOrderedUnitsForShop } from "@/lib/business-types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CameraBarcodeScanner } from "@/components/CameraBarcodeScanner";
import type { Category, Product, ProductUnit } from "@/types/database";

interface ProductsClientProps {
  shopId: string;
  businessType?: string | null;
  isWritable: boolean;
  initialProducts: Product[];
  initialCategories: Category[];
  openNewInitially?: boolean;
  initialFilter?: string;
}

interface ProductFormState {
  id?: string;
  name: string;
  name_local: string;
  category_id: string;
  barcode: string;
  brand: string;
  hsn_code: string;
  unit: ProductUnit;
  allow_loose_weight: boolean;
  buy_price: string;
  sell_price: string;
  gst_rate: string;
  mrp: string;
  stock_qty: string;
  low_stock_level: string;
  image_url: string;
  show_in_catalog: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  name_local: "",
  category_id: "",
  barcode: "",
  brand: "",
  hsn_code: "",
  unit: "pcs",
  allow_loose_weight: false,
  buy_price: "0",
  sell_price: "",
  gst_rate: "0",
  mrp: "",
  stock_qty: "0",
  low_stock_level: "5",
  image_url: "",
  show_in_catalog: true,
};

const SELECT_CLS =
  "w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition-[background-color,border-color,box-shadow] focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-600/15 focus:border-teal-600 hover:border-slate-300 min-h-[46px]";

export function ProductsClient({
  shopId,
  businessType,
  isWritable,
  initialProducts,
  initialCategories,
  openNewInitially = false,
  initialFilter = "all",
}: ProductsClientProps) {
  const { locale, t } = useI18n();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "low">(initialFilter === "low" ? "low" : "all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const [modalOpen, setModalOpen] = useState(openNewInitially && isWritable);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [inlineSuccess, setInlineSuccess] = useState<string | null>(null);
  const [lastSavedName, setLastSavedName] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [scannerTarget, setScannerTarget] = useState<"search" | "form" | null>(null);
  const addAnotherRef = useRef(false);
  const formBodyRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Category quick add
  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingCat, setAddingCat] = useState(false);

  // Stock adjustment modal
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  // Listen to USB / Bluetooth barcode scanners
  useBarcodeWedge({
    enabled: !adjustTarget,
    onScan: (code) => {
      if (modalOpen) {
        setForm((prev) => ({ ...prev, barcode: code }));
      } else {
        setQuery(code);
      }
    },
  });

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === "low" && !isLowStock(Number(p.stock_qty), Number(p.low_stock_level))) {
        return false;
      }
      if (categoryFilter !== "all" && p.category_id !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.name_local?.toLowerCase().includes(q) ?? false) ||
        (p.barcode?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, query, filter, categoryFilter]);

  function openNew() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setInlineSuccess(null);
    setModalOpen(true);
  }

  function openEdit(p: Product) {
    setForm({
      id: p.id,
      name: p.name,
      name_local: p.name_local ?? "",
      category_id: p.category_id ?? "",
      barcode: p.barcode ?? "",
      brand: p.brand ?? "",
      hsn_code: p.hsn_code ?? "",
      unit: p.unit,
      allow_loose_weight: p.allow_loose_weight,
      buy_price: String(p.buy_price),
      sell_price: String(p.sell_price),
      gst_rate: String(p.gst_rate ?? 0),
      mrp: p.mrp !== null && p.mrp !== undefined ? String(p.mrp) : "",
      stock_qty: String(p.stock_qty),
      low_stock_level: String(p.low_stock_level),
      image_url: p.image_url ?? "",
      show_in_catalog: p.show_in_catalog,
    });
    setFormError(null);
    setInlineSuccess(null);
    setModalOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressProductImage(file, 640, 0.78);
      if (compressed.size > 512 * 1024) {
        throw new Error("Image is still too large after compression. Choose a smaller photo.");
      }
      const supabase = createClient();
      const path = `${shopId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(path, compressed, {
          contentType: compressed.type,
          upsert: false,
        });
      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(path);

      setForm((prev) => ({ ...prev, image_url: publicUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    const keepOpenForNext = addAnotherRef.current && !form.id;
    addAnotherRef.current = false;
    setFormError(null);
    setInlineSuccess(null);

    const parsed = productSchema.safeParse({
      ...form,
      category_id: form.category_id || null,
      mrp: form.mrp.trim() === "" ? null : Number(form.mrp),
      image_url: form.image_url || null,
      is_active: true,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || "Invalid product details");
      formBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        shop_id: shopId,
        name: parsed.data.name,
        name_local: parsed.data.name_local || null,
        category_id: parsed.data.category_id || null,
        barcode: parsed.data.barcode || null,
        brand: parsed.data.brand || null,
        hsn_code: parsed.data.hsn_code || null,
        unit: parsed.data.unit,
        allow_loose_weight: parsed.data.allow_loose_weight,
        buy_price: parsed.data.buy_price,
        sell_price: parsed.data.sell_price,
        gst_rate: parsed.data.gst_rate,
        mrp: parsed.data.mrp ?? null,
        low_stock_level: parsed.data.low_stock_level,
        image_url: parsed.data.image_url || null,
        show_in_catalog: parsed.data.show_in_catalog,
        is_active: true,
      };

      if (form.id) {
        // Keep stock changes routed through atomic adjust/stock-in RPCs
        const { data, error } = await supabase
          .from("products")
          .update(payload)
          .eq("id", form.id)
          .eq("shop_id", shopId)
          .select("*")
          .single();
        if (error) throw error;
        setProducts((prev) => prev.map((p) => (p.id === form.id ? (data as Product) : p)));
      } else {
        const { data, error } = await supabase
          .from("products")
          .insert({ ...payload, stock_qty: parsed.data.stock_qty })
          .select("*")
          .single();
        if (error) throw error;
        setProducts((prev) =>
          [...prev, data as Product].sort((a, b) => a.name.localeCompare(b.name))
        );
      }

      const savedName = parsed.data.name;
      setLastSavedName(savedName);
      showToast(t("products.saved"));

      if (keepOpenForNext) {
        setForm({
          ...EMPTY_FORM,
          category_id: form.category_id,
          unit: form.unit,
          gst_rate: form.gst_rate,
        });
        setInlineSuccess(`"${savedName}" added! Enter your next item below.`);
        formBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(() => nameInputRef.current?.focus(), 120);
      } else {
        setModalOpen(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save product";
      setFormError(
        msg.includes("idx_products_shop_barcode")
          ? "Another product already uses this barcode."
          : msg
      );
      formBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(p: Product) {
    if (!isWritable) return;
    if (!window.confirm(`Archive "${p.name}"?`)) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("products")
      .update({ is_active: false })
      .eq("id", p.id)
      .eq("shop_id", shopId);
    if (!error) {
      setProducts((prev) => prev.filter((item) => item.id !== p.id));
      showToast(t("products.deleted"));
    }
  }

  async function handleAddCategory() {
    const trimmed = newCategoryName.trim();
    if (!trimmed || !isWritable) return;
    setAddingCat(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("categories")
        .insert({ shop_id: shopId, name: trimmed })
        .select("*")
        .single();
      if (error) throw error;
      setCategories((prev) => [...prev, data as Category]);
      setForm((prev) => ({ ...prev, category_id: (data as Category).id }));
      setNewCategoryName("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not add category");
    } finally {
      setAddingCat(false);
    }
  }

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    const parsed = stockAdjustSchema.safeParse({
      product_id: adjustTarget.id,
      qty_change: adjustQty,
      note: adjustNote,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || "Invalid adjustment");
      return;
    }

    setAdjusting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("adjust_stock", {
        p_shop_id: shopId,
        p_product_id: parsed.data.product_id,
        p_qty_change: parsed.data.qty_change,
        p_note: parsed.data.note || null,
      });
      if (error) throw error;
      const newStock = Number((data as { stock_after: number }).stock_after);
      setProducts((prev) =>
        prev.map((p) => (p.id === adjustTarget.id ? { ...p, stock_qty: newStock } : p))
      );
      setAdjustTarget(null);
      setAdjustQty("");
      setAdjustNote("");
      showToast(t("stockIn.success", { stock: formatQty(newStock, adjustTarget.unit) }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Adjustment failed");
    } finally {
      setAdjusting(false);
    }
  }

  const profitPreview = useMemo(() => {
    const sell = Number(form.sell_price) || 0;
    if (sell <= 0) return null;
    const buy = Number(form.buy_price) || 0;
    const gst = Number(form.gst_rate) || 0;
    const b = calcGstProfit(1, sell, buy, gst, true);
    const margin = calcProfitMarginPercent(buy, b.taxableAmount);
    return { ...b, margin };
  }, [form.sell_price, form.buy_price, form.gst_rate]);

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-4 right-4 z-[70] rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
            {t("products.title")}
          </h2>
          <p className="text-xs font-medium text-slate-500 mt-0.5 tabular-nums">
            {products.length} active items · Scan barcodes or add items with GST &amp; profit
          </p>
        </div>
        <Button onClick={openNew} disabled={!isWritable} size="md" className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          <span>{t("products.addProduct")}</span>
        </Button>
      </div>

      {/* Dedicated Post-Save Navigation Bar */}
      {lastSavedName && !modalOpen && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/90 p-4 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-emerald-950 truncate">
                  &ldquo;{lastSavedName}&rdquo; saved!
                </p>
                <p className="text-xs font-medium text-emerald-800/80 mt-0.5">
                  Choose what you want to do next:
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastSavedName(null)}
              aria-label="Dismiss"
              className="rounded-xl p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={openNew} disabled={!isWritable}>
              <Plus className="h-3.5 w-3.5" />
              Add Another Product
            </Button>
            <Link
              href="/stock-in"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100/60 min-h-[36px]"
            >
              <PackagePlus className="h-3.5 w-3.5 text-teal-700" />
              Go to Stock In →
            </Link>
            <Link
              href="/billing"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100/60 min-h-[36px]"
            >
              <Receipt className="h-3.5 w-3.5 text-teal-700" />
              Go to Billing →
            </Link>
          </div>
        </div>
      )}

      {/* Search + Camera Scan + Filter */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("products.searchPlaceholder")}
              className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm font-medium min-h-[46px] shadow-xs focus:outline-none focus:ring-4 focus:ring-teal-600/15 focus:border-teal-600"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => setScannerTarget("search")}
            aria-label="Scan barcode"
            className="min-h-[46px] px-3.5"
          >
            <ScanBarcode className="h-5 w-5 text-teal-700" />
          </Button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`flex-1 sm:flex-none rounded-2xl px-4 py-2 text-xs font-bold min-h-[46px] border transition cursor-pointer ${
              filter === "all"
                ? "bg-teal-700 text-white border-teal-700 shadow-sm"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {t("common.all")} ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("low")}
            className={`flex-1 sm:flex-none rounded-2xl px-4 py-2 text-xs font-bold min-h-[46px] border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              filter === "low"
                ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {t("common.lowStock")}
          </button>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              categoryFilter === "all"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t("common.all")}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                categoryFilter === cat.id
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {locale === "kn" && cat.name_local ? cat.name_local : cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Product List */}
      {filteredProducts.length === 0 ? (
        <div className="card-3d rounded-3xl border border-dashed border-slate-300 p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <Package className="h-7 w-7" />
          </div>
          <p className="mt-3 text-base font-extrabold text-slate-900">
            {t("products.emptyTitle")}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 max-w-xs mx-auto">
            {t("products.emptySubtitle")}
          </p>
          <Button onClick={openNew} disabled={!isWritable} className="mt-5">
            <Plus className="h-4 w-4" />
            {t("products.addProduct")}
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((p) => {
            const low = isLowStock(Number(p.stock_qty), Number(p.low_stock_level));
            const margin = calcProfitMarginPercent(Number(p.buy_price), Number(p.sell_price));
            const displayName = locale === "kn" && p.name_local ? p.name_local : p.name;

            return (
              <div key={p.id} className="card-3d flex flex-col rounded-3xl p-4">
                <div className="flex gap-3">
                  {p.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="h-16 w-16 rounded-2xl object-cover border border-slate-100 shrink-0 bg-slate-50"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 text-teal-700 font-extrabold text-base shrink-0">
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-slate-900">
                      {displayName}
                    </p>
                    {p.name_local && locale === "en" && (
                      <p className="truncate text-xs text-slate-500">{p.name_local}</p>
                    )}
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap tabular-nums">
                      <span className="text-sm font-extrabold text-teal-800">
                        {formatINR(Number(p.sell_price))}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        / {t(`units.${p.unit}`)}
                      </span>
                      {margin > 0 && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {margin}% margin
                        </span>
                      )}
                    </div>
                    {p.barcode && (
                      <p className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                        {p.barcode}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                      Number(p.stock_qty) <= 0
                        ? "bg-rose-100 text-rose-700"
                        : low
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {formatQty(Number(p.stock_qty), t(`units.${p.unit}`))}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!isWritable}
                      onClick={() => {
                        setAdjustTarget(p);
                        setAdjustQty("");
                        setAdjustNote("");
                      }}
                      className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      title={t("products.adjustStock")}
                    >
                      <SlidersHorizontal className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!isWritable}
                      onClick={() => openEdit(p)}
                      className="rounded-xl p-2 text-teal-700 hover:bg-teal-50 disabled:opacity-40 cursor-pointer"
                      title={t("common.edit")}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!isWritable}
                      onClick={() => handleArchive(p)}
                      className="rounded-xl p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                      title={t("common.delete")}
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Full-Height Sheet (Always-visible sticky header & Save footer!) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-4">
          <form
            onSubmit={handleSaveProduct}
            className="flex w-full max-w-xl flex-col h-[96dvh] sm:h-auto sm:max-h-[90dvh] rounded-t-3xl sm:rounded-3xl bg-slate-50 shadow-2xl overflow-hidden"
          >
            {/* Sticky Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Back to products"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <h3 className="truncate text-base font-extrabold text-slate-900">
                    {form.id ? t("products.editProduct") : t("products.addProduct")}
                  </h3>
                  <p className="text-[11px] font-medium text-slate-500">
                    Fill details &amp; tap {form.id ? "Save Changes" : "Save Product"} below
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div ref={formBodyRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {formError && (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-bold text-red-700">
                  {formError}
                </div>
              )}

              {inlineSuccess && (
                <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{inlineSuccess}</span>
                </div>
              )}

              {/* Section 1: Basic Info */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-4 space-y-3.5 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-teal-700">
                  <Package className="h-3.5 w-3.5" />
                  <span>Basic Details</span>
                </div>

                {/* Photo upload */}
                <div className="flex items-center gap-3.5 rounded-2xl bg-slate-50 p-3 border border-slate-100">
                  {form.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.image_url}
                      alt="Preview"
                      className="h-16 w-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-dashed border-slate-300 text-slate-400 shrink-0">
                      <ImagePlus className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50 min-h-[38px] shadow-xs">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                        disabled={uploadingPhoto}
                      />
                      <span>
                        {uploadingPhoto ? t("products.compressing") : t("products.uploadPhoto")}
                      </span>
                    </label>
                    {form.image_url ? (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, image_url: "" })}
                        className="block text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove photo
                      </button>
                    ) : (
                      <p className="text-[11px] text-slate-400">Optional · Auto-compressed WebP</p>
                    )}
                  </div>
                </div>

                <Input
                  ref={nameInputRef}
                  label={t("products.name")}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  placeholder="Sona Masoori Rice"
                />

                <Input
                  label={`${t("products.nameLocal")} (${t("common.optional")})`}
                  value={form.name_local}
                  onChange={(e) => setForm({ ...form, name_local: e.target.value })}
                  placeholder="ಸೋನಾ ಮಸೂರಿ ಅಕ್ಕಿ"
                />

                {/* Optional Brand & GST HSN Code */}
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label={`Brand (${t("common.optional")})`}
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="e.g. Classmate, MDH"
                  />
                  <Input
                    label={`HSN Code (${t("common.optional")})`}
                    value={form.hsn_code}
                    onChange={(e) => setForm({ ...form, hsn_code: e.target.value })}
                    placeholder="e.g. 0910, 4820"
                  />
                </div>

                {/* Barcode + Scan */}
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label={`${t("products.barcode")} (${t("common.optional")})`}
                      value={form.barcode}
                      onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                      placeholder="8901234567890"
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => setScannerTarget("form")}
                    className="shrink-0 min-h-[46px] border-teal-200 text-teal-800 hover:bg-teal-50"
                  >
                    <ScanBarcode className="h-4 w-4 text-teal-700" />
                    <span>Scan</span>
                  </Button>
                </div>

                {/* Category + Quick Add */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold tracking-wide text-slate-700">
                    {t("products.category")}
                  </label>
                  <select
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className={SELECT_CLS}
                  >
                    <option value="">{t("common.none")}</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder={t("products.addCategory")}
                      className="flex-1 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2 text-xs font-medium min-h-[38px] focus:bg-white focus:outline-none focus:border-teal-600"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={addingCat || !newCategoryName.trim()}
                      onClick={handleAddCategory}
                      className="min-h-[38px]"
                    >
                      {t("common.add")}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Section 2: Pricing & Profit */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-4 space-y-3.5 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  <Tag className="h-3.5 w-3.5" />
                  <span>Pricing, GST &amp; Profit</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label={t("products.buyPrice")}
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={form.buy_price}
                    onChange={(e) => setForm({ ...form, buy_price: e.target.value })}
                    required
                  />
                  <Input
                    label={t("products.sellPrice")}
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={form.sell_price}
                    onChange={(e) => setForm({ ...form, sell_price: e.target.value })}
                    required
                  />
                  <div>
                    <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-700">
                      GST %
                    </label>
                    <select
                      value={form.gst_rate}
                      onChange={(e) => setForm({ ...form, gst_rate: e.target.value })}
                      className={SELECT_CLS}
                    >
                      {GST_RATES.map((r) => (
                        <option key={r} value={String(r)}>
                          {r}%
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label={t("products.mrp")}
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    placeholder="Optional"
                  />
                </div>

                {profitPreview && (
                  <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-900 tabular-nums">
                    <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      Est. Profit / {form.unit}:{" "}
                      <strong>{formatINR(profitPreview.profitAmount)}</strong> · GST:{" "}
                      {formatINR(profitPreview.gstAmount)} · Margin: {profitPreview.margin}%
                    </span>
                  </div>
                )}
              </div>

              {/* Section 3: Stock & Visibility */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-4 space-y-3.5 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Stock &amp; Catalog</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-700">
                      {t("products.unit")}
                    </label>
                    <select
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value as ProductUnit })}
                      className={SELECT_CLS}
                    >
                      {getOrderedUnitsForShop(businessType).map((u) => (
                        <option key={u} value={u}>
                          {UNIT_LABELS[u] ?? t(`units.${u}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label={t("products.lowStockLevel")}
                    type="number"
                    step="any"
                    min="0"
                    inputMode="decimal"
                    value={form.low_stock_level}
                    onChange={(e) => setForm({ ...form, low_stock_level: e.target.value })}
                  />
                </div>

                {!form.id && (
                  <Input
                    label={t("products.stockQty")}
                    type="number"
                    step="any"
                    min="0"
                    inputMode="decimal"
                    value={form.stock_qty}
                    onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
                    hint="You can add more batches later from Stock In."
                  />
                )}

                <div className="grid gap-2 sm:grid-cols-2 pt-1">
                  <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs font-bold text-slate-800 cursor-pointer hover:border-teal-300">
                    <input
                      type="checkbox"
                      checked={form.allow_loose_weight}
                      onChange={(e) =>
                        setForm({ ...form, allow_loose_weight: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-teal-700"
                    />
                    <span>{t("products.looseWeight")}</span>
                  </label>
                  <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs font-bold text-slate-800 cursor-pointer hover:border-teal-300">
                    <input
                      type="checkbox"
                      checked={form.show_in_catalog}
                      onChange={(e) =>
                        setForm({ ...form, show_in_catalog: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-teal-700"
                    />
                    <span>{t("products.showInCatalog")}</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Always-Visible Sticky Footer with Dedicated Action Buttons */}
            <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-5 pb-safe shadow-[0_-8px_24px_-16px_rgba(15,23,42,0.18)]">
              <div className="flex flex-wrap gap-2">
                {form.id ? (
                  <>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => setModalOpen(false)}
                    >
                      {t("common.cancel")}
                    </Button>
                    <Button
                      type="submit"
                      className="flex-[2]"
                      disabled={saving || uploadingPhoto}
                    >
                      {saving ? t("common.loading") : "Save Changes"}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="submit"
                      variant="outline"
                      className="flex-1 border-teal-200 text-teal-800 hover:bg-teal-50"
                      disabled={saving || uploadingPhoto}
                      onClick={() => {
                        addAnotherRef.current = true;
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      <span>Save &amp; Add Next</span>
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={saving || uploadingPhoto}
                      onClick={() => {
                        addAnotherRef.current = false;
                      }}
                    >
                      {saving ? t("common.loading") : "Save Product"}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleAdjustSubmit}
            className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-4 shadow-2xl"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {t("products.adjustStock")}
              </h3>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                {adjustTarget.name} · Current:{" "}
                {formatQty(Number(adjustTarget.stock_qty), adjustTarget.unit)}
              </p>
            </div>
            <Input
              label={t("products.adjustmentQty")}
              type="number"
              step="any"
              required
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              placeholder="-2 or +5"
            />
            <Input
              label={t("products.adjustmentNote")}
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              placeholder="Damaged packet"
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setAdjustTarget(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" className="flex-1" disabled={adjusting}>
                {adjusting ? t("common.loading") : t("common.save")}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Camera Barcode Scanner */}
      {scannerTarget && (
        <CameraBarcodeScanner
          onDetected={(code) => {
            if (scannerTarget === "form") {
              setForm((prev) => ({ ...prev, barcode: code }));
            } else {
              setQuery(code);
            }
            setScannerTarget(null);
          }}
          onClose={() => setScannerTarget(null)}
        />
      )}
    </div>
  );
}
