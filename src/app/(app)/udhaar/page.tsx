import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { roundMoney } from "@/lib/money";
import { UdhaarClient, type CustomerQuickStats } from "@/components/udhaar/UdhaarClient";
import type { Customer } from "@/types/database";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function UdhaarPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const supabase = await createServerSupabaseClient();
  const [{ data: customers }, { data: billSummaries }, { data: orderSummaries }] =
    await Promise.all([
      supabase
        .from("customers")
        .select("*")
        .eq("shop_id", ctx.shop.id)
        .eq("is_active", true)
        .order("udhaar_balance", { ascending: false }),
      supabase
        .from("bills")
        .select("customer_id, total_amount, paid_amount, billed_at, status")
        .eq("shop_id", ctx.shop.id)
        .eq("status", "completed")
        .not("customer_id", "is", null)
        .order("billed_at", { ascending: false })
        .limit(1000),
      supabase
        .from("orders")
        .select("customer_id, customer_phone, updated_at")
        .eq("shop_id", ctx.shop.id)
        .order("updated_at", { ascending: false })
        .limit(1000),
    ]);

  const customerList = (customers ?? []) as Customer[];
  const phoneToCustomerId = new Map<string, string>();
  const statsMap: Record<string, CustomerQuickStats> = {};

  for (const c of customerList) {
    phoneToCustomerId.set(c.phone, c.id);
    statsMap[c.id] = {
      billsCount: 0,
      ordersCount: 0,
      totalPurchases: 0,
      totalPaid: 0,
      lastActivityAt: null,
    };
  }

  for (const b of billSummaries ?? []) {
    if (!b.customer_id || !statsMap[b.customer_id]) continue;
    const st = statsMap[b.customer_id];
    st.billsCount += 1;
    st.totalPurchases = roundMoney(st.totalPurchases + Number(b.total_amount ?? 0));
    st.totalPaid = roundMoney(st.totalPaid + Number(b.paid_amount ?? 0));
    if (!st.lastActivityAt || b.billed_at > st.lastActivityAt) {
      st.lastActivityAt = b.billed_at;
    }
  }

  for (const o of orderSummaries ?? []) {
    const cid = o.customer_id ?? phoneToCustomerId.get(o.customer_phone);
    if (!cid || !statsMap[cid]) continue;
    const st = statsMap[cid];
    st.ordersCount += 1;
    if (!st.lastActivityAt || o.updated_at > st.lastActivityAt) {
      st.lastActivityAt = o.updated_at;
    }
  }

  return (
    <UdhaarClient
      shop={ctx.shop}
      isWritable={ctx.isWritable}
      initialCustomers={customerList}
      initialStats={statsMap}
    />
  );
}
