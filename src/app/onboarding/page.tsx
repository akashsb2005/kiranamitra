"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Store } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/provider";
import { shopOnboardingSchema } from "@/lib/validation/schemas";
import { BUSINESS_GROUPS, BUSINESS_TYPES, getBusinessType } from "@/lib/business-types";
import { isEnvConfigured, slugify } from "@/lib/utils";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Locale } from "@/types/database";

export default function OnboardingPage() {
  const { locale, setLocale, t } = useI18n();
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameLocal, setNameLocal] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [phone, setPhone] = useState("");
  const [upiId, setUpiId] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [address, setAddress] = useState("");
  const [defaultLocale, setDefaultLocale] = useState<Locale>(locale);
  const [businessType, setBusinessType] = useState("grocery");
  const [businessTypeLabel, setBusinessTypeLabel] = useState("");
  const [addStarterCategories, setAddStarterCategories] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Immediately redirect EXISTING shop owners straight to /dashboard — never re-ask details!
  useEffect(() => {
    let active = true;
    async function checkShop() {
      if (!isEnvConfigured()) {
        if (active) setCheckingExisting(false);
        return;
      }
      const allowNew =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("create") === "1";

      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          window.location.assign("/login");
          return;
        }
        if (active) setSignedInEmail(user.email ?? null);

        if (!allowNew) {
          const { data: membership } = await supabase
            .from("shop_members")
            .select("shop_id")
            .eq("user_id", user.id)
            .eq("is_active", true)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (membership?.shop_id) {
            document.cookie = `kirana_active_shop_id=${membership.shop_id}; path=/; max-age=31536000; SameSite=Lax`;
            window.location.assign("/dashboard");
            return;
          }
        }
      } finally {
        if (active) setCheckingExisting(false);
      }
    }
    checkShop();
    return () => {
      active = false;
    };
  }, []);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = shopOnboardingSchema.safeParse({
      name,
      name_local: nameLocal,
      slug,
      phone,
      default_locale: defaultLocale,
      business_type: businessType,
      business_type_label: businessType === "custom" ? businessTypeLabel : "",
      address,
      city,
      pincode,
      upi_id: upiId,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check the form fields.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data: createdShopId, error: rpcError } = await supabase.rpc(
        "create_shop_with_owner",
        {
          p_name: parsed.data.name,
          p_slug: parsed.data.slug,
          p_phone: parsed.data.phone,
          p_default_locale: parsed.data.default_locale,
          p_name_local: parsed.data.name_local || null,
          p_address: parsed.data.address || null,
          p_city: parsed.data.city || null,
          p_pincode: parsed.data.pincode || null,
          p_upi_id: parsed.data.upi_id || null,
        }
      );

      if (rpcError) {
        if (rpcError.message.includes("duplicate key") || rpcError.message.includes("slug")) {
          throw new Error("That shop link is already taken. Try adding your area name.");
        }
        throw rpcError;
      }

      if (typeof createdShopId === "string" && createdShopId) {
        document.cookie = `kirana_active_shop_id=${createdShopId}; path=/; max-age=31536000; SameSite=Lax`;

        // Non-fatal: save selected shop/business type & starter categories
        try {
          await supabase
            .from("shops")
            .update({
              business_type: parsed.data.business_type,
              business_type_label: parsed.data.business_type_label || null,
            })
            .eq("id", createdShopId);
        } catch {
          // Ignore if migration 0017 not run yet
        }

        if (addStarterCategories) {
          try {
            const cfg = getBusinessType(parsed.data.business_type);
            if (cfg.starterCategories.length > 0) {
              await supabase.from("categories").insert(
                cfg.starterCategories.map((catName, idx) => ({
                  shop_id: createdShopId,
                  name: catName,
                  sort_order: idx + 1,
                }))
              );
            }
          } catch {
            // Non-fatal if categories insert fails
          }
        }
      }
      setLocale(parsed.data.default_locale);
      // Hard navigation opens the brand-new shop cleanly with zero stale cache
      window.location.assign("/dashboard");
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create shop");
    } finally {
      setLoading(false);
    }
  }

  if (checkingExisting) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-sm font-semibold text-slate-500">
        Checking your shop...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-white">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Store className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-slate-900">{t("app.name")}</span>
        </div>
        <LanguageSwitcher />
      </div>

      <div className="flex-1 px-4 py-8">
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-extrabold text-slate-900">{t("onboarding.title")}</h1>
          <p className="mt-1 text-sm text-slate-600">{t("onboarding.subtitle")}</p>

          {signedInEmail && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="truncate text-slate-600">
                Signed in as <strong className="text-slate-900">{signedInEmail}</strong>
              </span>
              <button
                type="button"
                onClick={async () => {
                  const supabase = createClient();
                  await supabase.auth.signOut({ scope: "local" });
                  document.cookie = "kirana_active_shop_id=; path=/; max-age=0; SameSite=Lax";
                  window.location.assign("/login");
                }}
                className="shrink-0 font-bold text-teal-700 hover:underline"
              >
                Switch account
              </button>
            </div>
          )}

          {error && (
            <div className="mt-4 flex gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label={t("onboarding.shopName")}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              required
              placeholder="Sri Lakshmi Provision Store"
            />

            <Input
              label={`${t("onboarding.shopNameLocal")} (${t("common.optional")})`}
              value={nameLocal}
              onChange={(e) => setNameLocal(e.target.value)}
              placeholder="ಶ್ರೀ ಲಕ್ಷ್ಮಿ ಪ್ರಾವಿಷನ್ ಸ್ಟೋರ್"
            />

            <div className="space-y-2 rounded-2xl border border-teal-100 bg-teal-50/40 p-3.5">
              <label className="block text-xs font-bold text-slate-800">
                Shop / Business Type
              </label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium min-h-[44px]"
              >
                {BUSINESS_GROUPS.map((group) => (
                  <optgroup key={group} label={group}>
                    {BUSINESS_TYPES.filter((b) => b.group === group).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <p className="text-[11px] text-slate-600">
                {getBusinessType(businessType).description}
              </p>
              {businessType === "custom" && (
                <Input
                  label="Custom Shop Category"
                  value={businessTypeLabel}
                  onChange={(e) => setBusinessTypeLabel(e.target.value)}
                  placeholder="e.g. Organic Honey Store, Toy Depot"
                />
              )}
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-0.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addStarterCategories}
                  onChange={(e) => setAddStarterCategories(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span>
                  Auto-add starter categories ({getBusinessType(businessType).starterCategories.slice(0, 3).join(", ")}...)
                </span>
              </label>
            </div>

            <Input
              label={t("onboarding.shopSlug")}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              required
              hint={`Your QR link: /s/${slug || "your-shop"}`}
              placeholder="sri-lakshmi-jayanagar"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t("onboarding.phone")}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                inputMode="tel"
                placeholder="9845012345"
              />
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t("onboarding.defaultLanguage")}
                </label>
                <select
                  value={defaultLocale}
                  onChange={(e) => setDefaultLocale(e.target.value as Locale)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
                >
                  <option value="en">English</option>
                  <option value="kn">ಕನ್ನಡ (Kannada)</option>
                </select>
              </div>
            </div>

            <Input
              label={`${t("onboarding.upiId")} (${t("common.optional")})`}
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="lakshmistore@okaxis"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={`${t("onboarding.city")} (${t("common.optional")})`}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru"
              />
              <Input
                label={`${t("onboarding.pincode")} (${t("common.optional")})`}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                inputMode="numeric"
                maxLength={6}
                placeholder="560011"
              />
            </div>

            <Input
              label={`${t("onboarding.address")} (${t("common.optional")})`}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="4th Block, Jayanagar"
            />

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? t("common.loading") : t("onboarding.submit")}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

