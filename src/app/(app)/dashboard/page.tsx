import Link from "next/link";
import { AlertTriangle, CalendarClock, IndianRupee, Package, PackagePlus, Plus } from "lucide-react";
import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { translate } from "@/lib/i18n";
import { formatINR, formatQty, roundMoney } from "@/lib/money";
import { daysUntilExpiry } from "@/lib/utils";
import type { Product, StockBatch } from "@/types/database";

export default async function DashboardPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const { shop, preferredLocale: locale } = ctx;
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const supabase = await createServerSupabaseClient();

  const [{ data: productsData }, { data: batchesData }] = await Promise.all([
    supabase
      .from("products")
      .select("id, stock_qty, low_stock_level, buy_price, is_active")
      .eq("shop_id", shop.id)
      .eq("is_active", true),
    supabase
      .from("stock_batches")
      .select("*, product:products(id, name, name_local, unit, barcode), supplier:suppliers(id, name)")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const products = (productsData ?? []) as Pick<
    Product,
    "id" | "stock_qty" | "low_stock_level" | "buy_price" | "is_active"
  >[];
  const batches = (batchesData ?? []) as StockBatch[];

  const totalProducts = products.length;
  const lowStockCount = products.filter((p) => Number(p.stock_qty) <= Number(p.low_stock_level)).length;
  const stockCostValue = roundMoney(
    products.reduce(
      (sum, p) => sum + Math.max(0, Number(p.stock_qty)) * Number(p.buy_price),
      0
    )
  );

  // Query batches expiring within 30 days
  const thirtyDaysOut = new Date();
  thirtyDaysOut.setDate(thirtyDaysOut.getDate() + 30);
  const { count: expiringCount } = await supabase
    .from("stock_batches")
    .select("id", { count: "exact", head: true })
    .eq("shop_id", shop.id)
    .gt("qty_remaining", 0)
    .not("expiry_date", "is", null)
    .lte("expiry_date", thirtyDaysOut.toISOString().slice(0, 10));

  const kpis = [
    {
      label: t("dashboard.totalProducts"),
      value: String(totalProducts),
      icon: Package,
      tone: "text-teal-700 bg-teal-50",
    },
    {
      label: t("dashboard.lowStockItems"),
      value: String(lowStockCount),
      icon: AlertTriangle,
      tone: lowStockCount > 0 ? "text-amber-700 bg-amber-50" : "text-slate-600 bg-slate-100",
    },
    {
      label: t("dashboard.expiringItems"),
      value: String(expiringCount ?? 0),
      icon: CalendarClock,
      tone: (expiringCount ?? 0) > 0 ? "text-red-700 bg-red-50" : "text-slate-600 bg-slate-100",
    },
    {
      label: t("dashboard.stockValue"),
      value: formatINR(stockCostValue, false),
      icon: IndianRupee,
      tone: "text-emerald-700 bg-emerald-50",
    },
  ];

  return (
    <div className="space-y-6 scene-3d">
      <div className="card-3d rounded-3xl p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
            {t("dashboard.welcome")}
          </h2>
          <p className="mt-1 text-xs text-slate-600">{t("dashboard.phaseNotice")}</p>
        </div>
        <div className="hidden sm:flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-lg shadow-teal-700/25 shrink-0">
          <Package className="h-6 w-6" />
        </div>
      </div>

      {/* 3D Glass KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="card-3d rounded-2xl p-4"
            >
              <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shadow-xs ${kpi.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {kpi.value}
              </p>
              <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-bold text-slate-800">{t("dashboard.quickActions")}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            href="/billing"
            className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-br from-teal-700 to-teal-600 px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-teal-800/20 hover:-translate-y-0.5 transition min-h-[56px]"
          >
            <IndianRupee className="h-5 w-5 shrink-0" />
            <span>{t("nav.billing")}</span>
          </Link>
          <Link
            href="/orders"
            className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-amber-700/20 hover:-translate-y-0.5 transition min-h-[56px]"
          >
            <Package className="h-5 w-5 shrink-0" />
            <span>{t("nav.orders")}</span>
          </Link>
          <Link
            href="/stock-in"
            className="card-3d flex items-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm font-bold text-slate-800 min-h-[56px]"
          >
            <PackagePlus className="h-5 w-5 text-teal-700 shrink-0" />
            <span>{t("dashboard.receiveStock")}</span>
          </Link>
          <Link
            href="/products?new=1"
            className="card-3d flex items-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm font-bold text-slate-800 min-h-[56px]"
          >
            <Plus className="h-5 w-5 text-teal-700 shrink-0" />
            <span>{t("dashboard.addProduct")}</span>
          </Link>
        </div>
        <Link
          href="/reports"
          className="card-3d flex items-center justify-between rounded-2xl px-4 py-3.5 text-xs font-bold text-emerald-900 border-emerald-200/70"
        >
          <span>View Profit, GST, Date-Range History &amp; Export CSV →</span>
        </Link>
      </div>

      {/* Recent Incoming Stock */}
      <section className="card-3d rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h3 className="text-sm font-bold text-slate-900">{t("dashboard.recentBatches")}</h3>
          <Link href="/stock-in" className="text-xs font-semibold text-teal-700 hover:underline">
            {t("nav.stockIn")} →
          </Link>
        </div>

        {batches.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            {t("dashboard.noRecentBatches")}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {batches.map((b) => {
              const expDays = daysUntilExpiry(b.expiry_date);
              return (
                <div key={b.id} className="flex items-center justify-between px-4 py-3 gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {b.product?.name ?? "Product"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatQty(Number(b.qty_received), b.product?.unit)} ·{" "}
                      {formatINR(Number(b.unit_cost))} / {b.product?.unit ?? "unit"}
                      {b.supplier?.name ? ` · ${b.supplier.name}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {b.expiry_date ? (
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          expDays !== null && expDays <= 0
                            ? "bg-red-100 text-red-700"
                            : expDays !== null && expDays <= 30
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {b.expiry_date}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {new Date(b.created_at).toLocaleDateString("en-IN")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

