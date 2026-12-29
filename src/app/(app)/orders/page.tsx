import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { OrdersClient } from "@/components/orders/OrdersClient";
import type { Order } from "@/types/database";

export default async function OrdersPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const supabase = await createServerSupabaseClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("*, order_items(*), customer:customers(id, username, udhaar_balance)")
    .eq("shop_id", ctx.shop.id)
    .order("created_at", { ascending: false })
    .limit(60);

  return (
    <OrdersClient
      shop={ctx.shop}
      isOwner={ctx.role === "owner" || ctx.isPlatformAdmin}
      isWritable={ctx.isWritable}
      initialOrders={(orders ?? []) as Order[]}
    />
  );
}

