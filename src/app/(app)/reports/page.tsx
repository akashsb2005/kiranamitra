import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { roundMoney, roundQty } from "@/lib/money";
import {
  ReportsClient,
  type CustomerReportRow,
  type ReportBillRow,
  type ReportOrderRow,
  type StockDiffRow,
  type StockMovementLogRow,
} from "@/components/reports/ReportsClient";
import type { Customer, ExportRecord, Product, StockBatch } from "@/types/database";

export const dynamic = "force-dynamic";

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const params = await searchParams;
  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);

  const fromDate = params.from ? new Date(params.from) : defaultFrom;
  const toDate = params.to ? new Date(params.to) : now;
  const safeFrom = Number.isNaN(fromDate.getTime()) ? defaultFrom : fromDate;
  const safeTo = Number.isNaN(toDate.getTime()) ? now : toDate;

  const fromIso = safeFrom.toISOString();
  const toIso = safeTo.toISOString();

  const { shop, role } = ctx;
  const isOwner = role === "owner" || ctx.isPlatformAdmin;
  const supabase = await createServerSupabaseClient();

  const in30Days = new Date();
  in30Days.setDate(in30Days.getDate() + 30);

  const [
    { data: billsData },
    { data: ordersData },
    { data: movementsData },
    { data: productsData },
    { data: customersData },
    { data: batchesData },
    { data: exportsData },
  ] = await Promise.all([
    supabase
      .from("bills")
      .select("*, customer:customers(id, name, phone, username, udhaar_balance)")
      .eq("shop_id", shop.id)
      .gte("billed_at", fromIso)
      .lte("billed_at", toIso)
      .order("billed_at", { ascending: false })
      .limit(500),
    supabase
      .from("orders")
      .select("*, customer:customers(id, name, phone, username, udhaar_balance)")
      .eq("shop_id", shop.id)
      .gte("created_at", fromIso)
      .lte("created_at", toIso)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("stock_movements")
      .select("id, product_id, movement_type, qty_change, stock_after, ref_type, note, created_at, product:products(name, unit)")
      .eq("shop_id", shop.id)
      .gte("created_at", fromIso)
      .lte("created_at", toIso)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("products")
      .select("*")
      .eq("shop_id", shop.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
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
    supabase
      .from("export_records")
      .select("*")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const bills = (billsData ?? []) as ReportBillRow[];
  const orders = (ordersData ?? []) as ReportOrderRow[];
  const products = (productsData ?? []) as Product[];
  const dueCustomers = (customersData ?? []) as Customer[];
  const expiringBatches = (batchesData ?? []) as StockBatch[];

  const completedBills = bills.filter((b) => b.status === "completed");
  const sales = roundMoney(completedBills.reduce((s, b) => s + Number(b.total_amount), 0));
  const gstTotal = roundMoney(completedBills.reduce((s, b) => s + Number(b.gst_total ?? 0), 0));
  const costTotal = roundMoney(completedBills.reduce((s, b) => s + Number(b.cost_total ?? 0), 0));
  const billProfit = (b: ReportBillRow) =>
    b.profit_total !== undefined && b.profit_total !== null
      ? Number(b.profit_total)
      : Number(b.total_amount) - Number(b.gst_total ?? 0) - Number(b.cost_total ?? 0);

  const netProfit = roundMoney(completedBills.reduce((s, b) => s + billProfit(b), 0));
  const lossBillsCount = completedBills.filter((b) => billProfit(b) < -0.01).length;

  const cashTotal = roundMoney(
    completedBills
      .filter((b) => b.payment_method === "cash")
      .reduce((s, b) => s + Number(b.paid_amount), 0)
  );
  const upiTotal = roundMoney(
    completedBills
      .filter((b) => b.payment_method === "upi")
      .reduce((s, b) => s + Number(b.paid_amount), 0)
  );
  const udhaarAdded = roundMoney(
    completedBills.reduce((s, b) => s + Number(b.udhaar_amount), 0)
  );
  const totalUdhaarDue = roundMoney(
    dueCustomers.reduce((s, c) => s + Number(c.udhaar_balance), 0)
  );
  const lowStockItems = products.filter(
    (p) => Number(p.stock_qty) <= Number(p.low_stock_level)
  );

  // Stock difference & detailed movement log
  const diffMap = new Map<string, StockDiffRow>();
  for (const p of products) {
    diffMap.set(p.id, {
      product_id: p.id,
      name: p.name,
      unit: p.unit,
      stock_in: 0,
      sold: 0,
      returned: 0,
      adjusted: 0,
      net_diff: 0,
      closing_stock: Number(p.stock_qty),
    });
  }

  const movementLogs: StockMovementLogRow[] = [];
  for (const m of movementsData ?? []) {
    const prodObj = Array.isArray(m.product) ? m.product[0] : m.product;
    const row = diffMap.get(m.product_id);
    const q = Number(m.qty_change);
    if (row) {
      row.net_diff = roundQty(row.net_diff + q);
      if (m.movement_type === "stock_in") row.stock_in = roundQty(row.stock_in + q);
      else if (m.movement_type === "sale" || m.movement_type === "online_order")
        row.sold = roundQty(row.sold + Math.abs(q));
      else if (m.movement_type === "adjustment") row.adjusted = roundQty(row.adjusted + q);
      else row.returned = roundQty(row.returned + q);
    }
    movementLogs.push({
      id: m.id,
      product_name: prodObj?.name ?? row?.name ?? "Product",
      unit: prodObj?.unit ?? row?.unit ?? "pcs",
      movement_type: m.movement_type,
      qty_change: q,
      stock_after: Number(m.stock_after ?? 0),
      note: m.note ?? null,
      created_at: m.created_at,
    });
  }

  // Per-customer transparent transactions & profit summary
  const custMap = new Map<string, CustomerReportRow>();
  const ensureCust = (key: string, info: { name: string; phone: string | null; username: string | null; udhaar_due: number }) => {
    let entry = custMap.get(key);
    if (!entry) {
      entry = {
        key,
        name: info.name,
        phone: info.phone,
        username: info.username,
        bills_count: 0,
        orders_count: 0,
        total_sales: 0,
        total_paid: 0,
        total_gst: 0,
        total_profit: 0,
        udhaar_due: info.udhaar_due,
        last_activity_at: null,
      };
      custMap.set(key, entry);
    }
    return entry;
  };

  for (const b of completedBills) {
    const c = Array.isArray(b.customer) ? b.customer[0] : b.customer;
    const key = c?.id ?? "walk_in_guest";
    const entry = ensureCust(key, {
      name: c?.name ?? "Walk-in Customer",
      phone: c?.phone ?? null,
      username: c?.username ?? null,
      udhaar_due: Number(c?.udhaar_balance ?? 0),
    });
    entry.bills_count += 1;
    entry.total_sales = roundMoney(entry.total_sales + Number(b.total_amount));
    entry.total_paid = roundMoney(entry.total_paid + Number(b.paid_amount));
    entry.total_gst = roundMoney(entry.total_gst + Number(b.gst_total ?? 0));
    entry.total_profit = roundMoney(entry.total_profit + billProfit(b));
    if (!entry.last_activity_at || b.billed_at > entry.last_activity_at) {
      entry.last_activity_at = b.billed_at;
    }
  }

  for (const o of orders) {
    const c = Array.isArray(o.customer) ? o.customer[0] : o.customer;
    const key = c?.id ?? o.customer_id ?? `phone:${o.customer_phone}`;
    const entry = ensureCust(key, {
      name: c?.name ?? o.customer_name,
      phone: c?.phone ?? o.customer_phone,
      username: c?.username ?? null,
      udhaar_due: Number(c?.udhaar_balance ?? 0),
    });
    entry.orders_count += 1;
    if (!entry.last_activity_at || o.updated_at > entry.last_activity_at) {
      entry.last_activity_at = o.updated_at;
    }
  }

  const customerBreakdown = Array.from(custMap.values()).sort(
    (a, b) => b.total_sales - a.total_sales || b.orders_count - a.orders_count
  );

  return (
    <ReportsClient
      shopId={shop.id}
      shopName={shop.name}
      isOwner={isOwner}
      fromValue={toLocalInput(safeFrom)}
      toValue={toLocalInput(safeTo)}
      summary={{
        sales,
        gstTotal,
        costTotal,
        netProfit,
        cashTotal,
        upiTotal,
        udhaarAdded,
        billsCount: completedBills.length,
        ordersCount: orders.length,
        totalUdhaarDue,
        dueCustomersCount: dueCustomers.length,
        lowStockCount: lowStockItems.length,
        lossBillsCount,
      }}
      bills={bills}
      orders={orders}
      customerBreakdown={customerBreakdown}
      movementLogs={movementLogs}
      stockDiffs={Array.from(diffMap.values())}
      lowStockItems={lowStockItems}
      expiringBatches={expiringBatches}
      dueCustomers={dueCustomers}
      initialExports={(exportsData ?? []) as ExportRecord[]}
    />
  );
}
