import Link from "next/link";
import { Barcode, Languages, QrCode, ShieldCheck, Store, WifiOff } from "lucide-react";
import { getRequestLocale } from "@/lib/auth/context";
import { translate } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export default async function LandingPage() {
  const locale = await getRequestLocale();
  const t = (key: string) => translate(locale, key);

  const features = [
    { icon: Barcode, title: t("landing.feat1Title"), desc: t("landing.feat1Desc") },
    { icon: WifiOff, title: t("landing.feat2Title"), desc: t("landing.feat2Desc") },
    { icon: QrCode, title: t("landing.feat3Title"), desc: t("landing.feat3Desc") },
    { icon: Languages, title: t("landing.feat4Title"), desc: t("landing.feat4Desc") },
  ];

  return (
    <div
      className="relative min-h-screen flex flex-col overflow-x-clip"
      style={{
        backgroundImage:
          "radial-gradient(at 10% 15%, rgba(20, 184, 166, 0.2) 0px, transparent 48%), radial-gradient(at 90% 25%, rgba(245, 158, 11, 0.16) 0px, transparent 45%), radial-gradient(at 50% 90%, rgba(99, 102, 241, 0.14) 0px, transparent 48%), linear-gradient(135deg, #f0fdfa 0%, #f8fafc 55%, #eef2ff 100%)",
      }}
    >
      <div
        aria-hidden
        className="ambient-orb fixed -top-24 -left-24 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl"
      />
      <div
        aria-hidden
        className="ambient-orb fixed bottom-0 -right-24 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl"
        style={{ animationDelay: "-5s" }}
      />

      <header className="sticky top-0 z-20 border-b border-white/60 glass-bar shadow-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Store className="h-5 w-5" />
            </div>
            <span className="text-base font-extrabold text-slate-900">{t("app.name")}</span>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Link
              href="/login"
              className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 min-h-[38px] inline-flex items-center"
            >
              {t("landing.ctaLogin")}
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 scene-3d">
        <section className="mx-auto max-w-5xl px-4 py-12 md:py-20 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t("app.priceBadge")}
          </span>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 md:text-5xl leading-tight">
            {t("landing.heroTitle")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 md:text-lg">
            {t("landing.heroSubtitle")}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login?mode=signup"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl bg-teal-700 px-6 py-3.5 text-base font-bold text-white shadow-sm hover:bg-teal-800 min-h-[50px]"
            >
              {t("landing.ctaStart")}
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-800 hover:bg-slate-50 min-h-[50px]"
            >
              {t("landing.ctaLogin")}
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-12">
          <div className="grid gap-4 sm:grid-cols-2">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="card-3d rounded-2xl p-5"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-md shadow-teal-700/20">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-3 text-base font-bold text-slate-900">{feat.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-md px-4 pb-16">
          <div className="card-3d rounded-3xl border-2 border-teal-600/60 p-7 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              {t("landing.priceTitle")}
            </p>
            <div className="mt-2 flex items-baseline justify-center gap-1">
              <span className="text-4xl font-extrabold text-slate-900">
                {t("landing.priceAmount")}
              </span>
              <span className="text-sm font-medium text-slate-600">
                {t("landing.priceUnit")}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">{t("landing.priceSub")}</p>
            <Link
              href="/login?mode=signup"
              className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800 min-h-[48px]"
            >
              {t("landing.ctaStart")}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500 space-x-3">
        <span>{t("app.name")} · {t("app.tagline")}</span>
        <Link href="/admin/login" className="font-semibold text-teal-700 hover:underline">
          Admin Portal
        </Link>
      </footer>
    </div>
  );
}

