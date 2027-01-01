import { notFound, redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isEnvConfigured } from "@/lib/utils";
import { roundMoney } from "@/lib/money";
import { isAllowedAdminEmail } from "@/lib/auth/admin-guard";
import { getPlatformPaymentSettings } from "@/lib/platform-settings";
import {
  AdminClient,
  type AdminAuditRow,
  type AdminShopDetail,
  type AdminUserRow,
} from "@/components/admin/AdminClient";
import type { Shop } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!isEnvConfigured()) {
    return (
      <div className="p-8 text-center text-sm text-slate-600">
        Platform admin requires Supabase environment variables.
      </div>
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_platform_admin")
    .eq("id", user.id)
    .maybeSingle();

  // Completely hide Admin Portal from non-admin users (returns standard 404, zero hints/SQL leaked)
  if (!profile?.is_platform_admin || !isAllowedAdminEmail(user.email)) {
    notFound();
  }

  const admin = createAdminSupabaseClient();

  const [
    { data: shopsData },
    { data: membersData },
    { data: profilesData },
    { data: authUsersData },
    { data: productsData },
    { data: billsData },
    { data: ordersData },
    { data: customersData },
    { data: iotData },
    { data: auditData },
    pendingRenewalsRes,
    pendingApprovalsRes,
  ] = await Promise.all([
    admin.from("shops").select("*").order("created_at", { ascending: false }),
    admin.from("shop_members").select("id, shop_id, user_id, role, is_active, created_at"),
    admin.from("profiles").select("id, full_name, phone, is_platform_admin, created_at"),
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from("products").select("shop_id, is_active"),
    admin.from("bills").select("shop_id, status, total_amount, cost_total, gst_total"),
    admin.from("orders").select("shop_id, status, total_amount"),
    admin.from("customers").select("shop_id, udhaar_balance"),
    admin.from("iot_devices").select("shop_id, is_active"),
    admin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(50),
    admin
      .from("subscription_payment_proofs")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    admin
      .from("admin_login_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString()),
  ]);

  const shops = (shopsData ?? []) as Shop[];
  const authUsers = authUsersData?.users ?? [];
  const authMap = new Map(authUsers.map((u) => [u.id, u]));
  const profileMap = new Map((profilesData ?? []).map((p) => [p.id, p]));
  const shopMap = new Map(shops.map((s) => [s.id, s]));

  // Aggregate per-shop live metrics
  const prodCount = new Map<string, number>();
  for (const p of productsData ?? []) {
    if (p.is_active) prodCount.set(p.shop_id, (prodCount.get(p.shop_id) ?? 0) + 1);
  }

  const billStats = new Map<string, { count: number; sales: number; profit: number }>();
  for (const b of billsData ?? []) {
    if (b.status !== "completed") continue;
    const prev = billStats.get(b.shop_id) ?? { count: 0, sales: 0, profit: 0 };
    const sales = Number(b.total_amount ?? 0);
    const gst = Number(b.gst_total ?? 0);
    const cost = Number(b.cost_total ?? 0);
    billStats.set(b.shop_id, {
      count: prev.count + 1,
      sales: roundMoney(prev.sales + sales),
      profit: roundMoney(prev.profit + (sales - gst - cost)),
    });
  }

  const orderCount = new Map<string, number>();
  for (const o of ordersData ?? []) {
    orderCount.set(o.shop_id, (orderCount.get(o.shop_id) ?? 0) + 1);
  }

  const udhaarDue = new Map<string, { count: number; due: number }>();
  for (const c of customersData ?? []) {
    const prev = udhaarDue.get(c.shop_id) ?? { count: 0, due: 0 };
    const bal = Math.max(0, Number(c.udhaar_balance ?? 0));
    udhaarDue.set(c.shop_id, {
      count: prev.count + 1,
      due: roundMoney(prev.due + bal),
    });
  }

  const iotCount = new Map<string, number>();
  for (const d of iotData ?? []) {
    if (d.is_active) iotCount.set(d.shop_id, (iotCount.get(d.shop_id) ?? 0) + 1);
  }

  // Build detailed shop records with owner & staff logins
  const detailedShops: AdminShopDetail[] = shops.map((s) => {
    const shopMembers = (membersData ?? [])
      .filter((m) => m.shop_id === s.id)
      .map((m) => {
        const p = profileMap.get(m.user_id);
        const u = authMap.get(m.user_id);
        return {
          user_id: m.user_id,
          role: m.role as "owner" | "staff",
          is_active: Boolean(m.is_active),
          full_name: p?.full_name || u?.user_metadata?.full_name || "Unnamed User",
          email: u?.email ?? "—",
          phone: p?.phone || null,
          last_sign_in_at: u?.last_sign_in_at ?? null,
          created_at: m.created_at,
        };
      });

    const bs = billStats.get(s.id) ?? { count: 0, sales: 0, profit: 0 };
    const ud = udhaarDue.get(s.id) ?? { count: 0, due: 0 };

    return {
      shop: s,
      members: shopMembers,
      metrics: {
        products: prodCount.get(s.id) ?? 0,
        bills: bs.count,
        orders: orderCount.get(s.id) ?? 0,
        sales: bs.sales,
        profit: bs.profit,
        customers: ud.count,
        udhaar_due: ud.due,
        iot_bins: iotCount.get(s.id) ?? 0,
      },
    };
  });

  // Build complete platform users / login list
  const allUsers: AdminUserRow[] = authUsers.map((u) => {
    const p = profileMap.get(u.id);
    const memberships = (membersData ?? [])
      .filter((m) => m.user_id === u.id)
      .map((m) => ({
        shop_name: shopMap.get(m.shop_id)?.name ?? "Unknown Shop",
        shop_slug: shopMap.get(m.shop_id)?.slug ?? "",
        role: m.role as "owner" | "staff",
        is_active: Boolean(m.is_active),
      }));
    return {
      id: u.id,
      email: u.email ?? "—",
      full_name: p?.full_name || u.user_metadata?.full_name || "Unnamed",
      phone: p?.phone || null,
      is_platform_admin: Boolean(p?.is_platform_admin),
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
      memberships,
    };
  });

  const auditLogs: AdminAuditRow[] = (auditData ?? []).map((a) => ({
    id: a.id,
    action: a.action,
    entity_type: a.entity_type,
    shop_name: a.shop_id ? shopMap.get(a.shop_id)?.name ?? null : null,
    actor_email: a.actor_id ? authMap.get(a.actor_id)?.email ?? null : null,
    meta: (a.meta ?? {}) as Record<string, unknown>,
    created_at: a.created_at,
  }));

  const paymentSettings = await getPlatformPaymentSettings();
  const initialPendingRenewals = pendingRenewalsRes.error ? 0 : pendingRenewalsRes.count ?? 0;
  const initialPendingApprovals = pendingApprovalsRes.error ? 0 : pendingApprovalsRes.count ?? 0;

  return (
    <AdminClient
      initialShops={detailedShops}
      allUsers={allUsers}
      auditLogs={auditLogs}
      initialPaymentSettings={paymentSettings}
      initialPendingRenewals={initialPendingRenewals}
      initialPendingApprovals={initialPendingApprovals}
    />
  );
}
