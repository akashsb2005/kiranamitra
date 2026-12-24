import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  IndianRupee,
  TrendingUp,
} from "lucide-react";
import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { translate } from "@/lib/i18n";
import { formatINR, formatQty, roundMoney } from "@/lib/money";
import { daysUntilExpiry } from "@/lib/utils";
import type { Bill, Customer, Product, StockBatch } from "@/types/database";

export default async function ReportsPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const { shop, role, preferredLocale: locale } = ctx;
  const isOwner = role === "owner" || ctx.isPlatformAdmin;
  const t = (key: string) => translate(locale, key);

  const supabase = await createServerSupabaseClient();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const in30Days = new Date();
  in30Days.setDate(in30Days.getDate() + 30);

  const [{ data: billsData }, { data: productsData }, { data: customersData }, { data: batchesData }] =
    await Promise.all([
      supabase
        .from("bills")
        .select("*")
        .eq("shop_id", shop.id)
        .eq("status", "completed")
        .gte("billed_at", startOfToday.toISOString()),
      supabase
        .from("products")
        .select("*")
        .eq("shop_id", shop.id)
        .eq("is_active", true),
      supabase
        .from("customers")
        .select("*")
        .eq("shop_id", shop.id)
        .gt("udhaar_balance", 0)
        .order("udhaar_balance", { ascending: false }),
      supabase
        .from("stock_batches")
        .select("*, product:products(id, name, unit)")
        .eq("shop_id", shop.id)
        .gt("qty_remaining", 0)
        .not("expiry_date", "is", null)
        .lte("expiry_date", in30Days.toISOString().slice(0, 10))
        .order("expiry_date", { ascending: true }),
    ]);

  const bills = (billsData ?? []) as Bill[];
  const products = (productsData ?? []) as Product[];
  const dueCustomers = (customersData ?? []) as Customer[];
  const expiringBatches = (batchesData ?? []) as StockBatch[];

  const dailySales = roundMoney(bills.reduce((s, b) => s + Number(b.total_amount), 0));
  const dailyCost = roundMoney(bills.reduce((s, b) => s + Number(b.cost_total), 0));
  const dailyProfit = roundMoney(dailySales - dailyCost);
  const cashTotal = roundMoney(
    bills.filter((b) => b.payment_method === "cash").reduce((s, b) => s + Number(b.paid_amount), 0)
  );
  const upiTotal = roundMoney(
    bills.filter((b) => b.payment_method === "upi").reduce((s, b) => s + Number(b.paid_amount), 0)
  );
  const totalUdhaarDue = roundMoney(
    dueCustomers.reduce((s, c) => s + Number(c.udhaar_balance), 0)
  );
  const lowStockItems = products.filter(
    (p) => Number(p.stock_qty) <= Number(p.low_stock_level)
  );

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-extrabold text-slate-900">{t("nav.reports")}</h2>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <IndianRupee className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">{formatINR(dailySales)}</p>
          <p className="text-xs text-slate-500">Today&apos;s sales ({bills.length} bills)</p>
        </div>

        {isOwner && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <TrendingUp className="h-4 w-4" />
            </div>
            <p className="mt-3 text-2xl font-extrabold text-emerald-700">
              {formatINR(dailyProfit)}
            </p>
            <p className="text-xs text-slate-500">Est. gross profit today</p>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-700">
            <BookOpen className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-extrabold text-red-600">
            {formatINR(totalUdhaarDue)}
          </p>
          <p className="text-xs text-slate-500">Total udhaar due ({dueCustomers.length})</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-extrabold text-amber-700">{lowStockItems.length}</p>
          <p className="text-xs text-slate-500">Low stock items</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <h3 className="text-sm font-bold text-slate-900">Today&apos;s Payment Split</h3>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Cash collected</span>
            <span className="font-bold">{formatINR(cashTotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">UPI collected</span>
            <span className="font-bold">{formatINR(upiTotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">New Udhaar bills</span>
            <span className="font-bold text-red-600">
              {formatINR(
                roundMoney(bills.reduce((s, b) => s + Number(b.udhaar_amount), 0))
              )}
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <CalendarClock className="h-4 w-4 text-amber-600" />
            Expiring within 30 days ({expiringBatches.length})
          </h3>
          {expiringBatches.length === 0 ? (
            <p className="text-xs text-slate-400">All clear — no expiring batches.</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {expiringBatches.map((b) => {
                const days = daysUntilExpiry(b.expiry_date);
                return (
                  <div key={b.id} className="flex justify-between py-2 text-xs">
                    <span className="font-semibold text-slate-800">
                      {b.product?.name ?? "Item"} ({formatQty(Number(b.qty_remaining), b.product?.unit)})
                    </span>
                    <span
                      className={`font-bold ${
                        days !== null && days <= 0 ? "text-red-600" : "text-amber-700"
                      }`}
                    >
                      {b.expiry_date}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 md:col-span-2">
          <h3 className="text-sm font-bold text-slate-900">Low Stock Items ({lowStockItems.length})</h3>
          {lowStockItems.length === 0 ? (
            <p className="text-xs text-slate-400">All products are above low-stock levels.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {lowStockItems.map((p) => (
                <div
                  key={p.id}
                  className="flex justify-between rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs"
                >
                  <span className="font-bold text-amber-950 truncate">{p.name}</span>
                  <span className="font-bold text-red-700 shrink-0">
                    {formatQty(Number(p.stock_qty), p.unit)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

