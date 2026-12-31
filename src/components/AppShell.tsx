"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ClipboardList,
  Clock,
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
import { OrderRingMonitor } from "@/components/orders/OrderRingMonitor";
import { createClient } from "@/lib/supabase/client";
import { cn, isEnvConfigured } from "@/lib/utils";
import { getShopTheme, getThemeBackgroundStyle } from "@/lib/themes";
import { getBusinessType } from "@/lib/business-types";
import { Animated3DBackground } from "@/components/ui/Animated3DBackground";
import type { ShopRole } from "@/types/database";

interface AppShellProps {
  shopId: string;
  shopName: string;
  shopNameLocal?: string | null;
  role: ShopRole;
  isWritable: boolean;
  trialDaysLeft: number;
  trialMinutesLeft?: number;
  subscriptionStatus: string;
  isPlatformAdmin?: boolean;
  themePreset?: string | null;
  themeBgUrl?: string | null;
  businessType?: string | null;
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
  trialMinutesLeft,
  subscriptionStatus,
  themePreset,
  themeBgUrl,
  businessType,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const { locale, t } = useI18n();
  const [online, setOnline] = useState(true);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const bgStyle = getThemeBackgroundStyle(themePreset, themeBgUrl);
  const theme = getShopTheme(themePreset);
  const biz = getBusinessType(businessType);
  const visibleSidebarItems = SIDEBAR_ITEMS.filter(
    (item) => item.href !== "/iot" || biz.supportsIotScale
  );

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

  const isTrialing = subscriptionStatus === "trialing" && isWritable;
  const planText = isTrialing
    ? trialMinutesLeft !== undefined && trialMinutesLeft < 1440
      ? `Free trial · ${trialMinutesLeft} min left`
      : t("dashboard.trialLeft", { days: trialDaysLeft })
    : isWritable
    ? t("dashboard.activePlan")
    : t("dashboard.readOnly");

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
    window.location.assign("/login");
  }

  return (
    <div
      className="relative min-h-screen flex flex-col md:flex-row overflow-x-clip"
      style={bgStyle}
    >
      <Animated3DBackground preset={themePreset} customBgUrl={themeBgUrl} />
      {/* Instant 0ms top progress indicator when switching screens */}
      {pendingHref && (
        <div
          aria-hidden
          className="fixed top-0 inset-x-0 z-50 h-1 bg-teal-100 overflow-hidden no-print"
        >
          <div className="h-full w-2/3 bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-600 animate-pulse" />
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="relative z-10 hidden md:flex md:w-[248px] md:flex-col md:border-r glass-bar md:sticky md:top-0 md:h-screen shadow-[2px_0_24px_-16px_rgba(15,23,42,0.16)] no-print shrink-0">
        <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-100">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-md shrink-0"
            style={{
              background: `linear-gradient(135deg, ${theme.accentHex} 0%, #0f766e 100%)`,
              boxShadow: `0 8px 18px -6px ${theme.accentHex}80`,
            }}
          >
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-extrabold tracking-tight text-slate-900">
              {displayShopName}
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {role}
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {visibleSidebarItems.map((item) => {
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
                  "group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-75 active:scale-[0.98]",
                  active
                    ? "bg-gradient-to-r from-teal-700 to-teal-600 text-white shadow-[0_6px_16px_-6px_rgba(15,118,110,0.65)]"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                )}
              >
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] shrink-0 transition-colors",
                    active ? "text-white" : "text-slate-400 group-hover:text-teal-700"
                  )}
                />
                <span className="truncate">{t(item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3 space-y-2.5">
          <div
            className={cn(
              "flex items-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-bold border",
              isTrialing
                ? "bg-amber-50 border-amber-200/80 text-amber-900"
                : isWritable
                ? "bg-emerald-50 border-emerald-200/80 text-emerald-800"
                : "bg-red-50 border-red-200/80 text-red-700"
            )}
          >
            {isTrialing ? (
              <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            ) : isWritable ? (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600" />
            )}
            <span className="truncate">{planText}</span>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{t("common.logout")}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b glass-bar px-4 py-3 md:px-6 shadow-[0_4px_20px_-14px_rgba(15,23,42,0.12)] pt-safe no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white md:hidden shrink-0 shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${theme.accentHex} 0%, #0f766e 100%)`,
              }}
            >
              <Store className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-[15px] font-extrabold tracking-tight text-slate-900 md:text-lg">
                  {displayShopName}
                </h1>
                <span
                  className={cn(
                    "hidden sm:inline-block h-2 w-2 rounded-full shrink-0",
                    online ? "bg-emerald-500" : "bg-amber-500"
                  )}
                  title={online ? "Online" : "Offline"}
                />
              </div>
              <p
                className={cn(
                  "text-[11px] font-semibold md:hidden truncate",
                  isTrialing
                    ? "text-amber-700"
                    : isWritable
                    ? "text-emerald-700"
                    : "text-red-600"
                )}
              >
                {planText}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <AlertsBell shopId={shopId} />
            <Link
              href="/settings"
              aria-label={t("nav.settings")}
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 shadow-xs active:scale-95 transition"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <LanguageSwitcher />
            <button
              type="button"
              onClick={handleSignOut}
              aria-label={t("common.logout")}
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 shadow-xs hover:bg-red-50 hover:text-red-600 active:scale-95 transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Status Banners */}
        {!online && (
          <div className="flex items-center gap-2 bg-amber-100 border-b border-amber-200 px-4 py-2 text-xs font-bold text-amber-900 no-print">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t("app.offlineNotice")}</span>
          </div>
        )}

        {!isWritable && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-rose-50 border-b border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-800 no-print">
            <span className="inline-flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{t("app.readOnlyBanner")}</span>
            </span>
            {role === "owner" && (
              <Link
                href="/settings#plan"
                className="shrink-0 rounded-full bg-rose-600 px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-rose-700 active:scale-95 transition-transform"
              >
                Renew via UPI →
              </Link>
            )}
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-3.5 pb-28 sm:p-5 md:p-7 md:pb-10 max-w-6xl w-full mx-auto">
          <OrderRingMonitor shopId={shopId} />
          {children}
        </main>
      </div>

      {/* Native-App Floating Mobile Bottom Navigation Dock */}
      <div className="fixed bottom-0 inset-x-0 z-30 px-2.5 pb-safe md:hidden no-print pointer-events-none">
        <nav className="nav-dock pointer-events-auto flex items-center justify-around rounded-3xl px-1.5 py-1.5 mb-1.5">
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
                  "flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl text-[10px] font-bold transition-colors duration-75 active:scale-95 min-h-[52px]",
                  active ? "text-teal-800" : "text-slate-500"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-100",
                    active
                      ? "bg-teal-700 text-white shadow-[0_4px_12px_-3px_rgba(15,118,110,0.65)]"
                      : "bg-transparent"
                  )}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="truncate max-w-[60px]">{t(item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
