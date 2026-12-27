import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { BillingClient } from "@/components/billing/BillingClient";
import type { Customer, Product, StockBatch } from "@/types/database";

export default async function BillingPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const supabase = await createServerSupabaseClient();
  const [{ data: products }, { data: customers }, { data: batches }] = await Promise.all([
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
    supabase
      .from("stock_batches")
      .select("*")
      .eq("shop_id", ctx.shop.id)
      .gt("qty_remaining", 0)
      .order("expiry_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
  ]);

  return (
    <BillingClient
      shop={ctx.shop}
      isWritable={ctx.isWritable}
      initialProducts={(products ?? []) as Product[]}
      initialCustomers={(customers ?? []) as Customer[]}
      initialBatches={(batches ?? []) as StockBatch[]}
    />
  );
}
