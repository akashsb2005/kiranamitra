import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  ClipboardList,
  IndianRupee,
  Package,
  PackagePlus,
  Plus,
  QrCode,
  Receipt,
  Sparkles,
} from "lucide-react";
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
  const thirtyDaysOut = new Date();
  thirtyDaysOut.setDate(thirtyDaysOut.getDate() + 30);

  const [{ data: productsData }, { data: batchesData }, { count: expiringCount }] =
    await Promise.all([
      supabase
        .from("products")
        .select("id, stock_qty, low_stock_level, buy_price, is_active")
        .eq("shop_id", shop.id)
        .eq("is_active", true),
      supabase
        .from("stock_batches")
        .select(
          "*, product:products(id, name, name_local, unit, barcode), supplier:suppliers(id, name)"
        )
        .eq("shop_id", shop.id)
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("stock_batches")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", shop.id)
        .gt("qty_remaining", 0)
        .not("expiry_date", "is", null)
        .lte("expiry_date", thirtyDaysOut.toISOString().slice(0, 10)),
    ]);

  const products = (productsData ?? []) as Pick<
    Product,
    "id" | "stock_qty" | "low_stock_level" | "buy_price" | "is_active"
  >[];
  const batches = (batchesData ?? []) as StockBatch[];

  const totalProducts = products.length;
  const lowStockCount = products.filter(
    (p) => Number(p.stock_qty) <= Number(p.low_stock_level)
  ).length;
  const stockCostValue = roundMoney(
    products.reduce(
      (sum, p) => sum + Math.max(0, Number(p.stock_qty)) * Number(p.buy_price),
      0
    )
  );
  const expCount = expiringCount ?? 0;

  const kpis = [
    {
      label: t("dashboard.totalProducts"),
      value: String(totalProducts),
      icon: Package,
      href: "/products",
      iconBg: "from-teal-500 to-emerald-600 shadow-teal-600/30",
      border: "border-slate-200/80",
      accent: "text-slate-900",
    },
    {
      label: t("dashboard.lowStockItems"),
      value: String(lowStockCount),
      icon: AlertTriangle,
      href: "/products",
      iconBg:
        lowStockCount > 0
          ? "from-amber-400 to-orange-500 shadow-orange-500/30"
          : "from-slate-400 to-slate-500 shadow-slate-400/20",
      border: lowStockCount > 0 ? "border-amber-300/80" : "border-slate-200/80",
      accent: lowStockCount > 0 ? "text-amber-700" : "text-slate-900",
    },
    {
      label: t("dashboard.expiringItems"),
      value: String(expCount),
      icon: CalendarClock,
      href: "/reports",
      iconBg:
        expCount > 0
          ? "from-rose-500 to-red-600 shadow-red-500/30"
          : "from-slate-400 to-slate-500 shadow-slate-400/20",
      border: expCount > 0 ? "border-rose-300/80" : "border-slate-200/80",
      accent: expCount > 0 ? "text-rose-700" : "text-slate-900",
    },
    {
      label: t("dashboard.stockValue"),
      value: formatINR(stockCostValue, false),
      icon: IndianRupee,
      href: "/reports",
      iconBg: "from-emerald-500 to-green-600 shadow-emerald-600/30",
      border: "border-slate-200/80",
      accent: "text-emerald-800",
    },
  ];

  const actions = [
    {
      href: "/billing",
      label: t("nav.billing"),
      sub: "Fast counter bill",
      icon: Receipt,
      style:
        "bg-gradient-to-br from-teal-700 to-emerald-600 text-white shadow-[0_10px_22px_-10px_rgba(15,118,110,0.75)]",
      iconWrap: "bg-white/20 text-white",
      subClass: "text-teal-100",
    },
    {
      href: "/orders",
      label: t("nav.orders"),
      sub: "Live QR orders",
      icon: ClipboardList,
      style:
        "bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-[0_10px_22px_-10px_rgba(234,88,12,0.65)]",
      iconWrap: "bg-white/20 text-white",
      subClass: "text-amber-50",
    },
    {
      href: "/stock-in",
      label: t("dashboard.receiveStock"),
      sub: "In / Out & lots",
      icon: PackagePlus,
      style: "card-3d text-slate-900",
      iconWrap: "bg-teal-50 text-teal-700",
      subClass: "text-slate-500",
    },
    {
      href: "/products?new=1",
      label: t("dashboard.addProduct"),
      sub: "Barcode / GST",
      icon: Plus,
      style: "card-3d text-slate-900",
      iconWrap: "bg-indigo-50 text-indigo-700",
      subClass: "text-slate-500",
    },
    {
      href: "/udhaar",
      label: t("nav.udhaar"),
      sub: "Customer ledger",
      icon: BookOpen,
      style: "card-3d text-slate-900",
      iconWrap: "bg-amber-50 text-amber-700",
      subClass: "text-slate-500",
    },
    {
      href: "/settings/qr",
      label: "Shop QR",
      sub: "Print poster",
      icon: QrCode,
      style: "card-3d text-slate-900",
      iconWrap: "bg-emerald-50 text-emerald-700",
      subClass: "text-slate-500",
    },
  ];

  const displayShop = locale === "kn" && shop.name_local ? shop.name_local : shop.name;

  return (
    <div className="space-y-5 scene-3d">
      {/* Signature Dark-Emerald Hero Card */}
      <section className="card-hero rounded-3xl p-5 sm:p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wide text-teal-100">
              <Sparkles className="h-3 w-3 text-amber-300" />
              {displayShop}
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              {t("dashboard.welcome")}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-teal-100/85 max-w-xl">
              {lowStockCount > 0 || expCount > 0
                ? `${lowStockCount} low stock · ${expCount} expiring within 30 days — tap any card to review.`
                : "All stock levels look healthy today. Ready for fast billing and QR orders."}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/billing"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-teal-900 shadow-lg hover:bg-teal-50 active:scale-[0.97] transition min-h-[48px]"
            >
              <Receipt className="h-4 w-4 text-teal-700" />
              <span>{t("nav.billing")}</span>
            </Link>
            <Link
              href="/reports"
              aria-label={t("nav.reports")}
              className="inline-flex items-center justify-center rounded-2xl bg-white/15 border border-white/25 px-3.5 py-3 text-white hover:bg-white/25 active:scale-[0.97] transition min-h-[48px]"
            >
              <BarChart3 className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Elevated KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className={`card-3d group rounded-3xl p-4 sm:p-5 border ${kpi.border} active:scale-[0.98]`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md ${kpi.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-teal-600 transition-colors" />
              </div>
              <p
                className={`mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${kpi.accent}`}
              >
                {kpi.value}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">{kpi.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions Deck */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold tracking-tight text-slate-900">
            {t("dashboard.quickActions")}
          </h3>
          <Link
            href="/reports"
            className="text-xs font-bold text-teal-700 hover:underline inline-flex items-center gap-1"
          >
            Profit &amp; GST Reports <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className={`flex flex-col justify-between gap-3 rounded-2xl p-4 transition-transform duration-100 hover:-translate-y-0.5 active:scale-[0.97] min-h-[104px] ${action.style}`}
              >
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${action.iconWrap}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold leading-snug">{action.label}</p>
                  <p className={`text-[11px] font-medium mt-0.5 ${action.subClass}`}>
                    {action.sub}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent Incoming Stock Feed */}
      <section className="card-3d rounded-3xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {t("dashboard.recentBatches")}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Latest supplier deliveries &amp; lot expiry status
            </p>
          </div>
          <Link
            href="/stock-in"
            className="rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700 hover:bg-teal-100 transition"
          >
            {t("nav.stockIn")} →
          </Link>
        </div>

        {batches.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <PackagePlus className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-700">
              {t("dashboard.noRecentBatches")}
            </p>
            <Link
              href="/stock-in"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("dashboard.receiveStock")}
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {batches.map((b) => {
              const expDays = daysUntilExpiry(b.expiry_date);
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between px-5 py-3.5 gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 font-extrabold text-xs shrink-0">
                      {(b.product?.name ?? "P").slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {b.product?.name ?? "Product"}
                      </p>
                      <p className="text-xs text-slate-500 truncate tabular-nums">
                        {formatQty(Number(b.qty_received), b.product?.unit)} ·{" "}
                        {formatINR(Number(b.unit_cost))} / {b.product?.unit ?? "unit"}
                        {b.supplier?.name ? ` · ${b.supplier.name}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {b.expiry_date ? (
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                          expDays !== null && expDays <= 0
                            ? "bg-rose-100 text-rose-700"
                            : expDays !== null && expDays <= 30
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {b.expiry_date}
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400 tabular-nums">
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
