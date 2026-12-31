import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { OrdersClient } from "@/components/orders/OrdersClient";
import type { Customer, Order, Product } from "@/types/database";

export default async function OrdersPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const supabase = await createServerSupabaseClient();
  const [{ data: orders }, { data: products }, { data: customers }] = await Promise.all([
    supabase
      .from("orders")
      .select("*, order_items(*), customer:customers(id, username, udhaar_balance)")
      .eq("shop_id", ctx.shop.id)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("products")
      .select("*")
      .eq("shop_id", ctx.shop.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("customers")
      .select("*")
      .eq("shop_id", ctx.shop.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  return (
    <OrdersClient
      shop={ctx.shop}
      isOwner={ctx.role === "owner" || ctx.isPlatformAdmin}
      isWritable={ctx.isWritable}
      initialOrders={(orders ?? []) as Order[]}
      products={(products ?? []) as Product[]}
      customers={(customers ?? []) as Customer[]}
    />
  );
}
