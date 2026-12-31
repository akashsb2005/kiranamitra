import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ProductsClient } from "@/components/products/ProductsClient";
import type { Category, Product } from "@/types/database";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; filter?: string }>;
}) {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const params = await searchParams;
  const supabase = await createServerSupabaseClient();

  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase
      .from("products")
      .select("*")
      .eq("shop_id", ctx.shop.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("categories")
      .select("*")
      .eq("shop_id", ctx.shop.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  return (
    <ProductsClient
      shopId={ctx.shop.id}
      businessType={ctx.shop.business_type}
      isWritable={ctx.isWritable}
      initialProducts={(products ?? []) as Product[]}
      initialCategories={(categories ?? []) as Category[]}
      openNewInitially={params.new === "1"}
      initialFilter={params.filter}
    />
  );
}

