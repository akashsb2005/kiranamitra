import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { roundMoney, roundQty } from "@/lib/money";
import { ReportsClient, type StockDiffRow } from "@/components/reports/ReportsClient";
import type { Bill, Customer, ExportRecord, Order, Product, StockBatch } from "@/types/database";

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
      .select("*")
      .eq("shop_id", shop.id)
      .gte("billed_at", fromIso)
      .lte("billed_at", toIso)
      .order("billed_at", { ascending: false })
      .limit(500),
    supabase
      .from("orders")
      .select("*")
      .eq("shop_id", shop.id)
      .gte("created_at", fromIso)
      .lte("created_at", toIso)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("stock_movements")
      .select("product_id, movement_type, qty_change")
      .eq("shop_id", shop.id)
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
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

  const bills = (billsData ?? []) as Bill[];
  const orders = (ordersData ?? []) as Order[];
  const products = (productsData ?? []) as Product[];
  const dueCustomers = (customersData ?? []) as Customer[];
  const expiringBatches = (batchesData ?? []) as StockBatch[];

  const completedBills = bills.filter((b) => b.status === "completed");
  const sales = roundMoney(completedBills.reduce((s, b) => s + Number(b.total_amount), 0));
  const gstTotal = roundMoney(completedBills.reduce((s, b) => s + Number(b.gst_total ?? 0), 0));
  const costTotal = roundMoney(completedBills.reduce((s, b) => s + Number(b.cost_total ?? 0), 0));
  const netProfit = roundMoney(
    completedBills.reduce(
      (s, b) =>
        s +
        (b.profit_total !== undefined && b.profit_total !== null
          ? Number(b.profit_total)
          : Number(b.total_amount) - Number(b.gst_total ?? 0) - Number(b.cost_total ?? 0)),
      0
    )
  );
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

  // Stock difference aggregation in range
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
  for (const m of movementsData ?? []) {
    const row = diffMap.get(m.product_id);
    if (!row) continue;
    const q = Number(m.qty_change);
    row.net_diff = roundQty(row.net_diff + q);
    if (m.movement_type === "stock_in") row.stock_in = roundQty(row.stock_in + q);
    else if (m.movement_type === "sale" || m.movement_type === "online_order")
      row.sold = roundQty(row.sold + Math.abs(q));
    else if (m.movement_type === "adjustment") row.adjusted = roundQty(row.adjusted + q);
    else row.returned = roundQty(row.returned + q);
  }

  return (
    <ReportsClient
      shopId={shop.id}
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
      }}
      bills={bills}
      orders={orders}
      stockDiffs={Array.from(diffMap.values())}
      lowStockItems={lowStockItems}
      expiringBatches={expiringBatches}
      dueCustomers={dueCustomers}
      initialExports={(exportsData ?? []) as ExportRecord[]}
    />
  );
}
