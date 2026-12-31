"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  Download,
  FileSpreadsheet,
  IndianRupee,
  MessageCircle,
  Search,
  Share2,
  TrendingUp,
} from "lucide-react";
import { formatINR, formatQty } from "@/lib/money";
import { daysUntilExpiry } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import type { Bill, Customer, ExportRecord, Order, Product, StockBatch } from "@/types/database";

export interface ReportCustomerRef {
  id: string;
  name: string;
  phone: string | null;
  username?: string | null;
  udhaar_balance?: number;
}

export type ReportBillRow = Bill & { customer?: ReportCustomerRef | ReportCustomerRef[] | null };
export type ReportOrderRow = Order & { customer?: ReportCustomerRef | ReportCustomerRef[] | null };

export interface CustomerReportRow {
  key: string;
  name: string;
  phone: string | null;
  username: string | null;
  bills_count: number;
  orders_count: number;
  total_sales: number;
  total_paid: number;
  total_gst: number;
  total_profit: number;
  udhaar_due: number;
  last_activity_at: string | null;
}

export interface StockMovementLogRow {
  id: string;
  product_name: string;
  unit: string;
  movement_type: string;
  qty_change: number;
  stock_after: number;
  note: string | null;
  created_at: string;
}

export interface StockDiffRow {
  product_id: string;
  name: string;
  unit: string;
  stock_in: number;
  sold: number;
  returned: number;
  adjusted: number;
  net_diff: number;
  closing_stock: number;
}

interface ReportsClientProps {
  shopId: string;
  shopName?: string;
  isOwner: boolean;
  fromValue: string;
  toValue: string;
  summary: {
    sales: number;
    gstTotal: number;
    costTotal: number;
    netProfit: number;
    cashTotal: number;
    upiTotal: number;
    udhaarAdded: number;
    billsCount: number;
    ordersCount: number;
    totalUdhaarDue: number;
    dueCustomersCount: number;
    lowStockCount: number;
    lossBillsCount?: number;
  };
  bills: ReportBillRow[];
  orders: ReportOrderRow[];
  customerBreakdown?: CustomerReportRow[];
  movementLogs?: StockMovementLogRow[];
  stockDiffs: StockDiffRow[];
  lowStockItems: Product[];
  expiringBatches: StockBatch[];
  dueCustomers: Customer[];
  initialExports: ExportRecord[];
}

function toDatetimeLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ReportsClient({
  shopId,
  shopName = "KiranaMitra",
  isOwner,
  fromValue,
  toValue,
  summary,
  bills,
  orders,
  customerBreakdown = [],
  movementLogs = [],
  stockDiffs,
  lowStockItems,
  expiringBatches,
  initialExports,
}: ReportsClientProps) {
  const router = useRouter();
  const [from, setFrom] = useState(fromValue);
  const [to, setTo] = useState(toValue);
  const [tab, setTab] = useState<"customers" | "bills" | "orders" | "stock" | "log" | "alerts">("customers");
  const [customerQuery, setCustomerQuery] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportsList, setExportsList] = useState<ExportRecord[]>(initialExports);
  const [toast, setToast] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return customerBreakdown;
    return customerBreakdown.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone?.toLowerCase().includes(q) ?? false) ||
        (c.username?.toLowerCase().includes(q) ?? false)
    );
  }, [customerBreakdown, customerQuery]);

  const referText = encodeURIComponent(
    `Hi! I'm using KiranaMitra for ${shopName} — fast billing, QR & phone orders, auto stock updates, Udhaar 360° & profit reports. Only ₹199/month (just ₹6/day — less than a cup of tea! ☕) with a 3-day free trial! Try it: https://kiranamitra-omega.vercel.app/login?mode=signup`
  );

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  function applyRange(start: Date, end: Date) {
    const f = toDatetimeLocal(start);
    const t = toDatetimeLocal(end);
    setFrom(f);
    setTo(t);
    router.push(`/reports?from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}`);
  }

  function selectPreset(preset: "today" | "7d" | "1m" | "3m" | "1y") {
    const end = new Date();
    const start = new Date();
    if (preset === "today") start.setHours(0, 0, 0, 0);
    else if (preset === "7d") start.setDate(start.getDate() - 7);
    else if (preset === "1m") start.setMonth(start.getMonth() - 1);
    else if (preset === "3m") start.setMonth(start.getMonth() - 3);
    else if (preset === "1y") start.setFullYear(start.getFullYear() - 1);
    applyRange(start, end);
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      const res = await fetch("/api/reports/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shop_id: shopId, from, to }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Export failed");
      }
      const cd = res.headers.get("content-disposition") || "";
      const match = cd.match(/filename="([^"]+)"/);
      const filename = match?.[1] || `kiranamitra-report.csv`;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setExportsList((prev) => [
        {
          id: `local-${Date.now()}`,
          shop_id: shopId,
          report_type: "transactions_profit_stock",
          date_from: new Date(from).toISOString(),
          date_to: new Date(to).toISOString(),
          summary: {
            sales: summary.sales,
            gst: summary.gstTotal,
            profit: summary.netProfit,
            bills_count: summary.billsCount,
          },
          row_count: bills.length + orders.length + stockDiffs.length,
          csv_filename: filename,
          exported_by: null,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      showToast("CSV downloaded & export record saved!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed top-4 right-4 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-slate-900">Reports & Analytics</h2>
        <Button onClick={handleExportCsv} disabled={exporting} size="md">
          <Download className="h-4 w-4" />
          <span>{exporting ? "Exporting..." : "Export CSV (Auto-Saved)"}</span>
        </Button>
      </div>

      {/* Date / Time Range Filter */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["today", "Today"],
              ["7d", "Last 7 Days"],
              ["1m", "Past 1 Month"],
              ["3m", "Past 3 Months"],
              ["1y", "Past 1 Year"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => selectPreset(key)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-teal-50 hover:border-teal-600 hover:text-teal-800"
            >
              {label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
          }}
          className="grid gap-2.5 sm:grid-cols-[1fr_1fr_auto] items-end"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">From (Date & Time)</label>
            <input
              type="datetime-local"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">To (Date & Time)</label>
            <input
              type="datetime-local"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
            />
          </div>
          <Button type="submit" size="sm" className="min-h-[40px]">
            Apply Range
          </Button>
        </form>
      </section>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <IndianRupee className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">{formatINR(summary.sales)}</p>
          <p className="text-xs text-slate-500">
            Sales · {summary.billsCount} bills, {summary.ordersCount} orders
          </p>
        </div>

        {isOwner && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <TrendingUp className="h-4 w-4" />
            </div>
            <p className="mt-3 text-2xl font-extrabold text-emerald-700">
              {formatINR(summary.netProfit)}
            </p>
            <p className="text-xs text-slate-500">
              Net Profit (GST: {formatINR(summary.gstTotal)})
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-700">
            <BookOpen className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-extrabold text-red-600">
            {formatINR(summary.totalUdhaarDue)}
          </p>
          <p className="text-xs text-slate-500">
            Total Udhaar Due ({summary.dueCustomersCount})
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="mt-3 text-2xl font-extrabold text-amber-700">{summary.lowStockCount}</p>
          <p className="text-xs text-slate-500">Low Stock Items</p>
        </div>
      </div>

      {/* Payment Split Strip */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-center text-xs">
        <div>
          <p className="text-slate-500">Cash</p>
          <p className="font-extrabold text-slate-900">{formatINR(summary.cashTotal)}</p>
        </div>
        <div>
          <p className="text-slate-500">UPI</p>
          <p className="font-extrabold text-slate-900">{formatINR(summary.upiTotal)}</p>
        </div>
        <div>
          <p className="text-slate-500">New Udhaar</p>
          <p className="font-extrabold text-red-600">{formatINR(summary.udhaarAdded)}</p>
        </div>
      </div>

      {/* Loss-Protection Alert */}
      {isOwner && (summary.lossBillsCount ?? 0) > 0 && (
        <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-rose-800">
          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>
            Loss Alert: {summary.lossBillsCount} bill(s) in this date range sold below cost price. Check the Bills tab below to review and update selling prices!
          </span>
        </div>
      )}

      {/* Detailed Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex border-b border-slate-200 overflow-x-auto">
          {(
            [
              ["customers", `Customers (${customerBreakdown.length})`],
              ["bills", `Bills (${bills.length})`],
              ["orders", `Orders (${orders.length})`],
              ["stock", `Stock Diff (${stockDiffs.length})`],
              ["log", `Stock Log (${movementLogs.length})`],
              ["alerts", `Low & Expiry (${lowStockItems.length + expiringBatches.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex-1 whitespace-nowrap py-3 px-3 text-xs font-bold border-b-2 transition ${
                tab === key
                  ? "border-teal-700 text-teal-800 bg-teal-50/40"
                  : "border-transparent text-slate-500"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          {tab === "customers" && (
            <div className="space-y-3 p-3">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  value={customerQuery}
                  onChange={(e) => setCustomerQuery(e.target.value)}
                  placeholder="Search customer name, phone or @username..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs min-h-[38px]"
                />
              </div>
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
                  <tr>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Orders / Bills</th>
                    <th className="px-3 py-2.5">Sales</th>
                    <th className="px-3 py-2.5">Paid</th>
                    <th className="px-3 py-2.5">Pending Due</th>
                    {isOwner && <th className="px-3 py-2.5">Profit</th>}
                    <th className="px-3 py-2.5">Last Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400">
                        No customer transactions in this range.
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((c) => (
                      <tr key={c.key}>
                        <td className="px-3 py-2.5">
                          <p className="font-bold text-slate-900">
                            {c.name}
                            {c.username && (
                              <span className="ml-1 text-[10px] font-mono text-teal-700">
                                @{c.username}
                              </span>
                            )}
                          </p>
                          {c.phone && <p className="text-[10px] text-slate-500">{c.phone}</p>}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {c.orders_count} ord · {c.bills_count} bill
                        </td>
                        <td className="px-3 py-2.5 font-bold">{formatINR(c.total_sales)}</td>
                        <td className="px-3 py-2.5 text-emerald-700">{formatINR(c.total_paid)}</td>
                        <td className={`px-3 py-2.5 font-bold ${c.udhaar_due > 0 ? "text-rose-600" : "text-slate-400"}`}>
                          {formatINR(c.udhaar_due)}
                        </td>
                        {isOwner && (
                          <td className={`px-3 py-2.5 font-extrabold ${c.total_profit < 0 ? "text-rose-600" : "text-emerald-700"}`}>
                            {formatINR(c.total_profit)}
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-[11px] text-slate-500 whitespace-nowrap">
                          {c.last_activity_at
                            ? new Date(c.last_activity_at).toLocaleString("en-IN")
                            : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === "bills" && (
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-3 py-2.5">Bill #</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Billed Time</th>
                  <th className="px-3 py-2.5">Mode</th>
                  <th className="px-3 py-2.5">GST</th>
                  <th className="px-3 py-2.5">Total</th>
                  {isOwner && <th className="px-3 py-2.5">Profit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bills.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400">
                      No bills in this range.
                    </td>
                  </tr>
                ) : (
                  bills.map((b) => {
                    const c = Array.isArray(b.customer) ? b.customer[0] : b.customer;
                    const prof =
                      b.profit_total !== undefined && b.profit_total !== null
                        ? Number(b.profit_total)
                        : Number(b.total_amount) - Number(b.gst_total ?? 0) - Number(b.cost_total ?? 0);
                    const isLoss = prof < -0.01 && b.status === "completed";
                    return (
                      <tr
                        key={b.id}
                        className={
                          b.status === "voided"
                            ? "opacity-50 line-through"
                            : isLoss
                            ? "bg-rose-50/70"
                            : ""
                        }
                      >
                        <td className="px-3 py-2.5 font-bold">{b.bill_number}</td>
                        <td className="px-3 py-2.5">
                          {c?.name ?? "Walk-in"}
                          {c?.username && (
                            <span className="ml-1 text-[10px] font-mono text-teal-700">
                              @{c.username}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                          {new Date(b.billed_at).toLocaleString("en-IN")}
                        </td>
                        <td className="px-3 py-2.5 uppercase">{b.payment_method}</td>
                        <td className="px-3 py-2.5">{formatINR(Number(b.gst_total ?? 0))}</td>
                        <td className="px-3 py-2.5 font-bold">{formatINR(Number(b.total_amount))}</td>
                        {isOwner && (
                          <td className={`px-3 py-2.5 font-extrabold ${isLoss ? "text-rose-600" : "text-emerald-700"}`}>
                            {formatINR(prof)}
                            {isLoss && (
                              <span className="ml-1 rounded bg-rose-200 px-1 py-0.5 text-[9px] font-extrabold text-rose-900">
                                LOSS
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {tab === "orders" && (
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-3 py-2.5">Order #</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Ordered At</th>
                  <th className="px-3 py-2.5">Updated At</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Payment</th>
                  <th className="px-3 py-2.5">Total</th>
                  {isOwner && <th className="px-3 py-2.5">Profit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400">
                      No orders in this range.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-3 py-2.5">
                        <p className="font-bold">{o.order_number}</p>
                        <p className="text-[10px] uppercase text-slate-400">
                          {o.order_source ?? "qr"}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold">{o.customer_name}</p>
                        <p className="text-[10px] text-slate-500">{o.customer_phone}</p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                        {new Date(o.created_at).toLocaleString("en-IN")}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                        {new Date(o.updated_at).toLocaleString("en-IN")}
                      </td>
                      <td className="px-3 py-2.5 uppercase font-semibold">{o.status}</td>
                      <td className="px-3 py-2.5 uppercase">
                        {o.payment_method} · {o.payment_status.replace(/_/g, " ")}
                      </td>
                      <td className="px-3 py-2.5 font-bold">{formatINR(Number(o.total_amount))}</td>
                      {isOwner && (
                        <td className="px-3 py-2.5 font-bold text-emerald-700">
                          {formatINR(Number(o.profit_total ?? 0))}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "log" && (
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-3 py-2.5">Time</th>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Change</th>
                  <th className="px-3 py-2.5">Stock After</th>
                  <th className="px-3 py-2.5">Ref / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movementLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400">
                      No stock movements in this range.
                    </td>
                  </tr>
                ) : (
                  movementLogs.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                        {new Date(m.created_at).toLocaleString("en-IN")}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-slate-900">{m.product_name}</td>
                      <td className="px-3 py-2.5 uppercase text-[10px] font-bold text-slate-600">
                        {m.movement_type.replace(/_/g, " ")}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-extrabold ${
                          m.qty_change >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {m.qty_change >= 0 ? "+" : ""}
                        {formatQty(m.qty_change, m.unit)}
                      </td>
                      <td className="px-3 py-2.5 font-bold">
                        {formatQty(m.stock_after, m.unit)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">{m.note || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === "stock" && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5">In (+)</th>
                  <th className="px-3 py-2.5">Sold (-)</th>
                  <th className="px-3 py-2.5">Ret/Adj</th>
                  <th className="px-3 py-2.5">Net Diff</th>
                  <th className="px-3 py-2.5">Current</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockDiffs.map((s) => (
                  <tr key={s.product_id}>
                    <td className="px-3 py-2.5 font-bold">{s.name}</td>
                    <td className="px-3 py-2.5 text-emerald-700">+{formatQty(s.stock_in, s.unit)}</td>
                    <td className="px-3 py-2.5 text-red-600">-{formatQty(s.sold, s.unit)}</td>
                    <td className="px-3 py-2.5">{formatQty(s.returned + s.adjusted, s.unit)}</td>
                    <td
                      className={`px-3 py-2.5 font-bold ${
                        s.net_diff >= 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {s.net_diff >= 0 ? "+" : ""}
                      {formatQty(s.net_diff, s.unit)}
                    </td>
                    <td className="px-3 py-2.5 font-bold">{formatQty(s.closing_stock, s.unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "alerts" && (
            <div className="p-4 space-y-4">
              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-2">Low Stock ({lowStockItems.length})</h4>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {lowStockItems.map((p) => (
                    <div key={p.id} className="flex justify-between rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs">
                      <span className="font-bold truncate">{p.name}</span>
                      <span className="font-bold text-red-700 shrink-0">
                        {formatQty(Number(p.stock_qty), p.unit)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1">
                  <CalendarClock className="h-3.5 w-3.5 text-amber-600" />
                  Expiring within 30 days ({expiringBatches.length})
                </h4>
                <div className="divide-y divide-slate-100">
                  {expiringBatches.map((b) => {
                    const days = daysUntilExpiry(b.expiry_date);
                    return (
                      <div key={b.id} className="flex justify-between py-2 text-xs">
                        <span>{b.product?.name ?? "Item"} ({formatQty(Number(b.qty_remaining), b.product?.unit)})</span>
                        <span className={days !== null && days <= 0 ? "font-bold text-red-600" : "font-bold text-amber-700"}>
                          {b.expiry_date}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved Export Records History */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
          <FileSpreadsheet className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
            Saved Export Records ({exportsList.length})
          </h3>
        </div>
        {exportsList.length === 0 ? (
          <p className="p-5 text-center text-xs text-slate-400">
            Click &quot;Export CSV&quot; above — every export snapshot is automatically saved here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {exportsList.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{ex.csv_filename}</p>
                  <p className="text-slate-500">
                    {new Date(ex.date_from).toLocaleDateString("en-IN")} →{" "}
                    {new Date(ex.date_to).toLocaleDateString("en-IN")} · {ex.row_count} rows
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-teal-800">
                    Sales: {formatINR(Number(ex.summary?.sales ?? 0))}
                  </p>
                  {isOwner && (
                    <p className="text-[11px] font-semibold text-emerald-700">
                      Profit: {formatINR(Number(ex.summary?.profit ?? 0))}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      {/* Refer a Friend Shop Owner Card */}
      <section className="card-hero rounded-3xl p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
            <Share2 className="h-3.5 w-3.5" />
            Love KiranaMitra? Share with Shop Friends
          </p>
          <h3 className="mt-1 text-base font-extrabold">
            Help another shop or wholesale owner save time &amp; track every rupee of profit
          </h3>
          <p className="mt-0.5 text-xs text-teal-100/85">
            Fast billing, QR &amp; phone orders, live stock updates, Udhaar ledger &amp; GST reports.
          </p>
        </div>
        <a
          href={`https://wa.me/?text=${referText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-teal-900 shadow-lg hover:bg-teal-50 active:scale-[0.97] transition-transform min-h-[48px]"
        >
          <MessageCircle className="h-4 w-4 text-emerald-600" />
          Refer on WhatsApp
        </a>
      </section>
    </div>
  );
}
