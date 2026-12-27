import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StockInClient } from "@/components/stock/StockInClient";
import type { Customer, Product, StockBatch, StockMovement, Supplier } from "@/types/database";

export default async function StockInPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const supabase = await createServerSupabaseClient();

  const [
    { data: products },
    { data: suppliers },
    { data: customers },
    { data: batches },
    { data: movements },
  ] = await Promise.all([
    supabase
      .from("products")
      .select("*")
      .eq("shop_id", ctx.shop.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("suppliers")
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
      .select("*, product:products(id, name, name_local, unit, barcode), supplier:suppliers(id, name)")
      .eq("shop_id", ctx.shop.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("stock_movements")
      .select("*, product:products(id, name, unit)")
      .eq("shop_id", ctx.shop.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <StockInClient
      shopId={ctx.shop.id}
      gstInclusive={ctx.shop.gst_inclusive ?? true}
      isWritable={ctx.isWritable}
      initialProducts={(products ?? []) as Product[]}
      initialSuppliers={(suppliers ?? []) as Supplier[]}
      initialCustomers={(customers ?? []) as Customer[]}
      initialBatches={(batches ?? []) as StockBatch[]}
      initialMovements={(movements ?? []) as StockMovement[]}
    />
  );
}
