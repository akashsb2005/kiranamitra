import React from "react";
import Link from "next/link";
import { getActiveShopContext } from "@/lib/auth/context";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getActiveShopContext();

  if (!ctx) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Setup Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            Copy <code>.env.example</code> to <code>.env.local</code>, add your Supabase
            project URL and anon key, and run the migrations in <code>supabase/migrations/</code>.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      shopId={ctx.shop.id}
      shopName={ctx.shop.name}
      shopNameLocal={ctx.shop.name_local}
      role={ctx.role}
      isWritable={ctx.isWritable}
      trialDaysLeft={ctx.trialDaysLeft}
      trialMinutesLeft={ctx.trialMinutesLeft}
      subscriptionStatus={ctx.shop.subscription_status}
      isPlatformAdmin={ctx.isPlatformAdmin}
      themePreset={ctx.shop.theme_preset}
      themeBgUrl={ctx.shop.theme_bg_url}
      businessType={ctx.shop.business_type}
    >
      {children}
    </AppShell>
  );
}

