import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { computeShopWritability, isEnvConfigured } from "@/lib/utils";
import { DEFAULT_LOCALE, isValidLocale } from "@/lib/i18n";
import type { ActiveShopContext, Locale, Shop, ShopRole } from "@/types/database";

export const getRequestLocale = cache(async (fallback?: Locale): Promise<Locale> => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get("kirana_locale")?.value;
  if (isValidLocale(cookieLocale)) return cookieLocale;
  if (fallback && isValidLocale(fallback)) return fallback;
  return DEFAULT_LOCALE;
});

/**
 * Loads the authenticated user's active shop membership and writability status.
 * Wrapped in React `cache()` so layout + page share a SINGLE auth/DB round-trip.
 */
export const getActiveShopContext = cache(async (): Promise<ActiveShopContext | null> => {
  if (!isEnvConfigured()) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const cookieStore = await cookies();
  const preferredShopId = cookieStore.get("kirana_active_shop_id")?.value;

  // Parallelize profile & ALL active shop memberships
  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase
      .from("profiles")
      .select("preferred_locale, is_platform_admin")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("shop_members")
      .select("shop_id, role, created_at, shop:shops(*)")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
  ]);

  const validMemberships = (memberships ?? []).filter((m) => Boolean(m.shop));
  const membership =
    (preferredShopId
      ? validMemberships.find((m) => m.shop_id === preferredShopId)
      : undefined) ?? validMemberships[0];

  if (!membership || !membership.shop) {
    if (profile?.is_platform_admin) {
      redirect("/admin");
    }
    redirect("/onboarding");
  }

  const shop = (Array.isArray(membership.shop) ? membership.shop[0] : membership.shop) as Shop;
  const role = membership.role as ShopRole;
  const isPlatformAdmin = Boolean(profile?.is_platform_admin);
  const { isWritable, trialDaysLeft, trialMinutesLeft } = computeShopWritability(shop);

  const preferredLocale = await getRequestLocale(
    (profile?.preferred_locale as Locale) || shop.default_locale || DEFAULT_LOCALE
  );

  return {
    shop,
    role,
    isWritable: isPlatformAdmin || isWritable,
    trialDaysLeft,
    trialMinutesLeft,
    isPlatformAdmin,
    userId: user.id,
    userEmail: user.email ?? null,
    preferredLocale,
  };
});

