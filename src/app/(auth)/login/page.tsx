"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Languages,
  ShieldCheck,
  Store,
  WifiOff,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/provider";
import { cn, isEnvConfigured } from "@/lib/utils";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

function LoginForm() {
  const params = useSearchParams();
  const { locale, t } = useI18n();
  const nextParam = params.get("next");
  const safeNext = nextParam && nextParam.startsWith("/") ? nextParam : "/dashboard";
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(
    params.get("mode") === "signup" ? "signup" : "signin"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const configured = isEnvConfigured();

  // If the owner is already logged in on this device/APK, skip login & open their shop directly
  useEffect(() => {
    if (!configured || params.get("mode") === "signup") return;
    let active = true;
    async function checkExistingSession() {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active || !session?.user) return;
        const { data: membership } = await supabase
          .from("shop_members")
          .select("shop_id")
          .eq("user_id", session.user.id)
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (active && membership?.shop_id) {
          document.cookie = `kirana_active_shop_id=${membership.shop_id}; path=/; max-age=31536000; SameSite=Lax`;
          window.location.replace(
            safeNext === "/onboarding" ? "/dashboard" : safeNext
          );
        }
      } catch {
        // Stay on login screen if check fails
      }
    }
    checkExistingSession();
    return () => {
      active = false;
    };
  }, [configured, params, safeNext]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!configured) {
      setError(t("auth.configMissing"));
      return;
    }

    setLoading(true);
    setResetSent(false);
    try {
      const supabase = createClient();

      if (mode === "forgot") {
        const origin = window.location.origin;
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          {
            redirectTo: `${origin}/auth/callback?next=/reset-password`,
          }
        );
        if (resetErr) throw resetErr;
        setResetSent(true);
        return;
      }

      if (mode === "signup") {
        // Clear any previous shop owner session on this device before signing up a new owner
        await supabase.auth.signOut({ scope: "local" });
        document.cookie = "kirana_active_shop_id=; path=/; max-age=0; SameSite=Lax";

        // Direct instant registration (no email verification link required)
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim(),
            password,
            preferred_locale: locale,
          }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.error || "Could not create account");
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (signInError) throw signInError;

        // Hard navigation flushes any cached routes from a previous account on this device
        window.location.assign("/onboarding");
        return;
      } else {
        document.cookie = "kirana_active_shop_id=; path=/; max-age=0; SameSite=Lax";

        const { data: signInData, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
        if (signInError) throw signInError;
        if (!signInData.user) throw new Error("Sign in failed");

        const [{ data: membership }, { data: profile }] = await Promise.all([
          supabase
            .from("shop_members")
            .select("shop_id")
            .eq("user_id", signInData.user.id)
            .eq("is_active", true)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from("profiles")
            .select("is_platform_admin")
            .eq("id", signInData.user.id)
            .maybeSingle(),
        ]);

        let target = safeNext;
        if (membership?.shop_id) {
          document.cookie = `kirana_active_shop_id=${membership.shop_id}; path=/; max-age=31536000; SameSite=Lax`;
          if (target === "/onboarding") target = "/dashboard";
        } else if (profile?.is_platform_admin) {
          target = "/admin";
        } else {
          target = "/onboarding";
        }

        window.location.assign(target);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundImage:
          "radial-gradient(at 15% 12%, rgba(20, 184, 166, 0.2) 0px, transparent 50%), radial-gradient(at 85% 88%, rgba(245, 158, 11, 0.16) 0px, transparent 48%), linear-gradient(135deg, #f0fdfa 0%, #f8fafc 55%, #ecfeff 100%)",
      }}
    >
      <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 pt-safe">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-sm">
            <Store className="h-4.5 w-4.5" />
          </div>
          <span className="text-[15px] font-extrabold tracking-tight text-slate-900">
            {t("app.name")}
          </span>
        </Link>
        <LanguageSwitcher />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-6 pb-10">
        <div className="w-full max-w-[400px]">
          <div className="card-3d rounded-[28px] p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-700/25 shrink-0">
                <Store className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                  {mode === "signup" ? t("auth.signUp") : t("auth.title")}
                </h1>
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  {t("auth.subtitle")}
                </p>
              </div>
            </div>

            {/* Segmented Mode Switch */}
            <div className="mt-5 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                }}
                className={cn(
                  "rounded-xl py-2.5 text-xs font-extrabold transition-all cursor-pointer",
                  mode === "signin"
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                {t("auth.signIn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={cn(
                  "rounded-xl py-2.5 text-xs font-extrabold transition-all cursor-pointer",
                  mode === "signup"
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                {t("auth.signUp")}
              </button>
            </div>

            {nextParam && nextParam !== "/admin" && (
              <div className="mt-4 rounded-2xl bg-teal-50 border border-teal-200/80 px-3.5 py-2.5 text-xs font-semibold text-teal-900">
                {nextParam === "/onboarding"
                  ? "Sign in or create an account first to set up your shop."
                  : `Please sign in first to open ${nextParam}.`}
              </div>
            )}

            {!configured && (
              <div className="mt-4 flex gap-2 rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{t("auth.configMissing")}</span>
              </div>
            )}

            {error && (
              <div className="mt-4 flex gap-2 rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {resetSent && (
              <div className="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-semibold text-emerald-900">
                Password reset link sent to <strong>{email}</strong>! Open your Inbox (or Spam
                folder) and tap the link to set a new password.
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === "forgot" && (
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-800">Reset your password</p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                      setResetSent(false);
                    }}
                    className="text-xs font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    ← Back to Sign In
                  </button>
                </div>
              )}

              {mode === "signup" && (
                <Input
                  label={t("auth.fullNameLabel")}
                  name="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  autoComplete="name"
                  placeholder="Ramesh Kumar"
                />
              )}

              <Input
                label={t("auth.emailLabel")}
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="shop@example.com"
              />

              {mode !== "forgot" && (
                <div className="space-y-1">
                  <Input
                    label={t("auth.passwordLabel")}
                    name="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    placeholder="••••••"
                  />
                  {mode === "signin" && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setError(null);
                          setResetSent(false);
                        }}
                        className="text-xs font-bold text-teal-700 hover:underline cursor-pointer pt-0.5"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading
                  ? t("common.loading")
                  : mode === "forgot"
                  ? "Send Password Reset Link"
                  : mode === "signup"
                  ? t("auth.signUp")
                  : t("auth.signIn")}
              </Button>
            </form>
          </div>

          <div className="mt-4 flex items-center justify-center gap-4 text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
              Secure
            </span>
            <span className="inline-flex items-center gap-1">
              <WifiOff className="h-3.5 w-3.5 text-teal-600" />
              Offline-ready
            </span>
            <span className="inline-flex items-center gap-1">
              <Languages className="h-3.5 w-3.5 text-teal-600" />
              EN / ಕನ್ನಡ
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
