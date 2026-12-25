import { notFound } from "next/navigation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { computeShopWritability, isEnvConfigured } from "@/lib/utils";
import { StorefrontClient } from "@/components/storefront/StorefrontClient";
import type { PublicCatalogProduct, Shop } from "@/types/database";

export default async function PublicShopPage({
  params,
}: {
  params: Promise<{ shopSlug: string }>;
}) {
  const { shopSlug } = await params;

  if (!isEnvConfigured()) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-sm text-slate-600">
        Storefront requires Supabase environment variables configured in <code>.env.local</code>.
      </div>
    );
  }

  const admin = createAdminSupabaseClient();
  const { data: shopData } = await admin
    .from("shops")
    .select(
      "id, name, name_local, slug, phone, address, allow_pickup, allow_delivery, accept_public_orders, default_locale, theme_preset, theme_bg_url, is_active, subscription_status, trial_ends_at, current_period_end, grace_until"
    )
    .eq("slug", shopSlug.toLowerCase())
    .eq("is_active", true)
    .maybeSingle();

  if (!shopData) notFound();

  const shop = shopData as Shop;
  const { isWritable } = computeShopWritability(shop);
  const isUnavailable = !shop.accept_public_orders || !isWritable;

  const { data: products } = isUnavailable
    ? { data: [] }
    : await admin
        .from("public_shop_catalog")
        .select("*")
        .eq("shop_id", shop.id)
        .order("name", { ascending: true });

  return (
    <StorefrontClient
      shop={{
        name: shop.name,
        name_local: shop.name_local,
        slug: shop.slug,
        phone: shop.phone,
        address: shop.address,
        allow_pickup: shop.allow_pickup,
        allow_delivery: shop.allow_delivery,
        accept_public_orders: shop.accept_public_orders,
        default_locale: shop.default_locale,
        theme_preset: shop.theme_preset,
        theme_bg_url: shop.theme_bg_url,
      }}
      products={(products ?? []) as PublicCatalogProduct[]}
      isUnavailable={isUnavailable}
    />
  );
}

