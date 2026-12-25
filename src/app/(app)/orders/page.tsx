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
    .select("*, order_items(*)")
    .eq("shop_id", ctx.shop.id)
    .order("created_at", { ascending: false })
    .limit(60);

  return (
    <OrdersClient
      shopId={ctx.shop.id}
      shopName={ctx.shop.name}
      shopSlug={ctx.shop.slug}
      isWritable={ctx.isWritable}
      initialOrders={(orders ?? []) as Order[]}
    />
  );
}

