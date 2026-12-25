"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ClipboardList,
  Cpu,
  Home,
  LogOut,
  Package,
  PackagePlus,
  Receipt,
  Settings,
  ShieldCheck,
  Store,
  WifiOff,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AlertsBell } from "@/components/AlertsBell";
import { createClient } from "@/lib/supabase/client";
import { cn, isEnvConfigured } from "@/lib/utils";
import { getShopTheme, getThemeBackgroundStyle } from "@/lib/themes";
import type { ShopRole } from "@/types/database";

interface AppShellProps {
  shopId: string;
  shopName: string;
  shopNameLocal?: string | null;
  role: ShopRole;
  isWritable: boolean;
  trialDaysLeft: number;
  subscriptionStatus: string;
  isPlatformAdmin?: boolean;
  themePreset?: string | null;
  themeBgUrl?: string | null;
  children: React.ReactNode;
}

const SIDEBAR_ITEMS = [
  { href: "/dashboard", labelKey: "nav.dashboard", icon: Home },
  { href: "/billing", labelKey: "nav.billing", icon: Receipt },
  { href: "/orders", labelKey: "nav.orders", icon: ClipboardList },
  { href: "/products", labelKey: "nav.products", icon: Package },
  { href: "/stock-in", labelKey: "nav.stockIn", icon: PackagePlus },
  { href: "/udhaar", labelKey: "nav.udhaar", icon: BookOpen },
  { href: "/reports", labelKey: "nav.reports", icon: BarChart3 },
  { href: "/iot", labelKey: "nav.iot", icon: Cpu },
  { href: "/settings", labelKey: "nav.settings", icon: Settings },
];

const MOBILE_NAV_ITEMS = [
  { href: "/dashboard", labelKey: "nav.dashboard", icon: Home },
  { href: "/billing", labelKey: "nav.billing", icon: Receipt },
  { href: "/orders", labelKey: "nav.orders", icon: ClipboardList },
  { href: "/products", labelKey: "nav.products", icon: Package },
  { href: "/udhaar", labelKey: "nav.udhaar", icon: BookOpen },
];

export function AppShell({
  shopId,
  shopName,
  shopNameLocal,
  role,
  isWritable,
  trialDaysLeft,
  subscriptionStatus,
  isPlatformAdmin = false,
  themePreset,
  themeBgUrl,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, t } = useI18n();
  const [online, setOnline] = useState(true);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const theme = getShopTheme(themePreset);
  const bgStyle = getThemeBackgroundStyle(themePreset, themeBgUrl);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    setOnline(navigator.onLine);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const displayShopName = locale === "kn" && shopNameLocal ? shopNameLocal : shopName;

  async function handleSignOut() {
    try {
      document.cookie = "kirana_active_shop_id=; path=/; max-age=0; SameSite=Lax";
    } catch {
      // Ignore cookie errors
    }
    if (isEnvConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut({ scope: "local" });
    }
    // Hard navigation completely clears Next.js client router cache so next login sees only THEIR shop
    window.location.assign("/login");
  }

  return (
    <div
      className="relative min-h-screen flex flex-col md:flex-row overflow-x-clip"
      style={bgStyle}
    >
      {/* Subtle GPU-friendly 3D floating ambient depth orbs */}
      <div
        aria-hidden
        className="ambient-orb fixed -top-24 -left-24 h-72 w-72 rounded-full blur-3xl opacity-70 no-print"
        style={{ background: theme.orbA }}
      />
      <div
        aria-hidden
        className="ambient-orb fixed bottom-10 -right-24 h-80 w-80 rounded-full blur-3xl opacity-70 no-print"
        style={{ background: theme.orbB, animationDelay: "-5s" }}
      />

      {/* Desktop Sidebar */}
      <aside className="relative z-10 hidden md:flex md:w-60 md:flex-col md:border-r md:border-white/60 glass-bar md:sticky md:top-0 md:h-screen shadow-sm no-print">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shrink-0">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{displayShopName}</p>
            <p className="text-[11px] font-medium uppercase tracking-wide text-teal-700">
              {role}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const currentPath = pendingHref ?? pathname;
            const active =
              currentPath === item.href || currentPath.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (pathname !== item.href) setPendingHref(item.href);
                }}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors duration-75 active:scale-[0.98]",
                  active
                    ? "bg-teal-50 text-teal-800"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <Icon className={cn("h-5 w-5", active ? "text-teal-700" : "text-slate-400")} />
                <span>{t(item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3 space-y-2">
          {isPlatformAdmin && (
            <Link
              href="/admin"
              className="flex w-full items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-teal-300 hover:bg-slate-800"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Admin Console</span>
            </Link>
          )}
          <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
            {subscriptionStatus === "trialing" && isWritable
              ? t("dashboard.trialLeft", { days: trialDaysLeft })
              : isWritable
              ? t("dashboard.activePlan")
              : t("dashboard.readOnly")}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-4 w-4" />
            <span>{t("common.logout")}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/60 glass-bar px-4 py-3 md:px-6 shadow-xs no-print">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white md:hidden shrink-0">
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900 md:text-base">
                {displayShopName}
              </h1>
              <p className="text-[11px] text-slate-500 md:hidden">
                {subscriptionStatus === "trialing" && isWritable
                  ? t("dashboard.trialLeft", { days: trialDaysLeft })
                  : isWritable
                  ? t("dashboard.activePlan")
                  : t("dashboard.readOnly")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <AlertsBell shopId={shopId} />
            <Link
              href="/settings"
              aria-label={t("nav.settings")}
              className="md:hidden rounded-lg border border-slate-200 bg-white p-2 text-slate-600"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <LanguageSwitcher />
            <button
              type="button"
              onClick={handleSignOut}
              aria-label={t("common.logout")}
              className="md:hidden rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Status Banners */}
        {!online && (
          <div className="flex items-center gap-2 bg-amber-100 border-b border-amber-200 px-4 py-2 text-xs font-semibold text-amber-900 no-print">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t("app.offlineNotice")}</span>
          </div>
        )}

        {!isWritable && (
          <div className="flex items-center gap-2 bg-red-50 border-b border-red-200 px-4 py-2.5 text-xs font-semibold text-red-800 no-print">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{t("app.readOnlyBanner")}</span>
          </div>
        )}

        {/* Content */}
        <main className="flex-1 p-4 pb-24 md:p-6 md:pb-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex border-t border-slate-200 bg-white pb-safe md:hidden no-print">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const currentPath = pendingHref ?? pathname;
          const active =
            currentPath === item.href || currentPath.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => {
                if (pathname !== item.href) setPendingHref(item.href);
              }}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold min-h-[56px] transition-colors duration-75 active:scale-95",
                active ? "text-teal-700" : "text-slate-500"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
