import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Barcode,
  Check,
  Languages,
  PlayCircle,
  QrCode,
  Receipt,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  WifiOff,
} from "lucide-react";
import { getRequestLocale } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isEnvConfigured } from "@/lib/utils";
import { translate } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ home?: string }>;
}) {
  const params = await searchParams;

  // Auto-resume logged-in shop owners straight to /dashboard when reopening the app/APK
  // (0ms overhead for anonymous visitors because we check cookie existence first)
  if (params.home !== "1" && isEnvConfigured()) {
    const cookieStore = await cookies();
    const hasAuthCookie = cookieStore
      .getAll()
      .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));

    if (hasAuthCookie) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: membership } = await supabase
          .from("shop_members")
          .select("shop_id")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle();
        if (membership?.shop_id) {
          redirect("/dashboard");
        }
      }
    }
  }

  const locale = await getRequestLocale();
  const t = (key: string) => translate(locale, key);

  const features = [
    {
      icon: Barcode,
      title: t("landing.feat1Title"),
      desc: t("landing.feat1Desc"),
      bg: "from-teal-500 to-emerald-600 shadow-teal-600/25",
    },
    {
      icon: WifiOff,
      title: t("landing.feat2Title"),
      desc: t("landing.feat2Desc"),
      bg: "from-amber-400 to-orange-500 shadow-orange-500/25",
    },
    {
      icon: QrCode,
      title: t("landing.feat3Title"),
      desc: t("landing.feat3Desc"),
      bg: "from-indigo-500 to-violet-600 shadow-indigo-500/25",
    },
    {
      icon: Languages,
      title: t("landing.feat4Title"),
      desc: t("landing.feat4Desc"),
      bg: "from-emerald-500 to-teal-600 shadow-emerald-500/25",
    },
  ];

  const perks = [
    "Fast counter billing, loose weight & GST receipts",
    "Customer QR ordering with UPI & Cash alerts",
    "Multi-price stock lots & walk-in stock out",
    "Udhaar ledger, part payments & WhatsApp reminders",
    "Daily profit, GST & date-range CSV exports",
    "Works offline on budget Android phones",
  ];

  return (
    <div
      className="relative min-h-screen flex flex-col overflow-x-clip"
      style={{
        backgroundImage:
          "radial-gradient(at 12% 8%, rgba(20, 184, 166, 0.2) 0px, transparent 48%), radial-gradient(at 88% 18%, rgba(245, 158, 11, 0.16) 0px, transparent 44%), radial-gradient(at 50% 92%, rgba(16, 185, 129, 0.14) 0px, transparent 48%), linear-gradient(180deg, #f0fdfa 0%, #f8fafc 45%, #f1f5f9 100%)",
      }}
    >
      <header className="sticky top-0 z-20 border-b glass-bar shadow-[0_4px_20px_-14px_rgba(15,23,42,0.12)] pt-safe">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-700/25">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-[15px] font-extrabold tracking-tight text-slate-900 leading-none">
                {t("app.name")}
              </span>
              <span className="block text-[10px] font-semibold text-teal-700 mt-0.5">
                Retail &amp; Wholesale OS
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-full bg-gradient-to-b from-teal-600 to-teal-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-teal-500 hover:to-teal-700 active:scale-95 transition min-h-[38px]"
            >
              {t("landing.ctaLogin")}
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 scene-3d">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="text-center lg:text-left lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 border border-amber-200 px-3.5 py-1.5 text-xs font-extrabold text-amber-900 shadow-xs">
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                {t("app.priceBadge")}
              </span>
              <h1 className="mt-5 text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
                {t("landing.heroTitle")}
              </h1>
              <p className="mx-auto lg:mx-0 mt-4 max-w-xl text-base text-slate-600 leading-relaxed">
                {t("landing.heroSubtitle")}
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-center lg:justify-start justify-center gap-3">
                <Link
                  href="/login?mode=signup"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-teal-600 to-teal-700 px-7 py-3.5 text-base font-extrabold text-white shadow-[0_12px_26px_-10px_rgba(15,118,110,0.7)] hover:from-teal-500 hover:to-teal-700 active:scale-[0.98] transition min-h-[54px]"
                >
                  <span>{t("landing.ctaStart")}</span>
                  <ArrowRight className="h-4.5 w-4.5" />
                </Link>
                <Link
                  href="/demo"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border border-teal-200 bg-teal-50/90 px-6 py-3.5 text-base font-extrabold text-teal-800 shadow-xs hover:bg-teal-100 active:scale-[0.98] transition min-h-[54px]"
                >
                  <PlayCircle className="h-5 w-5 text-teal-700" />
                  <span>Watch Demo Video</span>
                </Link>
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-7 py-3.5 text-base font-bold text-slate-800 shadow-xs hover:bg-slate-50 active:scale-[0.98] transition min-h-[54px]"
                >
                  {t("landing.ctaLogin")}
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  Isolated shop data
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <WifiOff className="h-4 w-4 text-teal-600" />
                  Works offline
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Languages className="h-4 w-4 text-teal-600" />
                  English &amp; ಕನ್ನಡ
                </span>
              </div>
            </div>

            {/* Crisp Visual Preview Card */}
            <div className="lg:col-span-5">
              <div className="card-hero mx-auto max-w-sm rounded-[28px] p-5 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                      <Store className="h-4.5 w-4.5 text-teal-200" />
                    </div>
                    <div>
                      <p className="text-sm font-extrabold">Sri Lakshmi Mart</p>
                      <p className="text-[11px] text-teal-200/80">Live Counter Preview</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-400/20 border border-emerald-300/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                    ● LIVE
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                    <p className="text-[11px] text-teal-100/80 font-medium">Today Sales</p>
                    <p className="mt-1 text-xl font-extrabold tabular-nums">₹18,450</p>
                    <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                      <TrendingUp className="h-3 w-3" /> +22% today
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                    <p className="text-[11px] text-teal-100/80 font-medium">Net Profit</p>
                    <p className="mt-1 text-xl font-extrabold tabular-nums text-amber-300">
                      ₹3,120
                    </p>
                    <p className="mt-1 text-[10px] font-bold text-teal-100/75">
                      GST auto-calc
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-2xl bg-white/10 border border-white/15 p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/25 text-amber-200">
                      <Receipt className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-bold">New QR Order · UPI</p>
                      <p className="text-[10px] text-teal-100/75">5 items · Tap to confirm</p>
                    </div>
                  </div>
                  <span className="text-sm font-extrabold tabular-nums">₹640</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="card-3d rounded-3xl p-5">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md ${feat.bg}`}
                  >
                    <Icon className="h-5.5 w-5.5" />
                  </div>
                  <h2 className="mt-4 text-base font-extrabold text-slate-900">
                    {feat.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pricing Card */}
        <section className="mx-auto max-w-lg px-4 pb-16 sm:px-6">
          <div className="card-3d rounded-[32px] border-2 border-teal-600/40 p-7 sm:p-8 text-center">
            <span className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-teal-700">
              {t("landing.priceTitle")}
            </span>
            <div className="mt-3 flex items-baseline justify-center gap-1">
              <span className="text-5xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                {t("landing.priceAmount")}
              </span>
              <span className="text-sm font-bold text-slate-500">
                {t("landing.priceUnit")}
              </span>
            </div>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-4 py-1.5 text-xs sm:text-sm font-extrabold text-amber-950 shadow-xs">
              <span>☕</span>
              <span>{t("landing.chaiLine")}</span>
            </div>
            <p className="mt-2.5 text-xs font-medium text-slate-500">{t("landing.priceSub")}</p>

            <ul className="mt-6 space-y-2.5 text-left">
              {perks.map((perk) => (
                <li
                  key={perk}
                  className="flex items-start gap-2.5 text-sm font-medium text-slate-700"
                >
                  <span className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            <Link
              href="/login?mode=signup"
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-teal-600 to-teal-700 px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_10px_22px_-8px_rgba(15,118,110,0.65)] hover:from-teal-500 hover:to-teal-700 active:scale-[0.98] transition min-h-[52px]"
            >
              <span>{t("landing.ctaStart")}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/80 py-6 text-center text-xs font-medium text-slate-500">
        {t("app.name")} · {t("app.tagline")}
      </footer>
    </div>
  );
}
