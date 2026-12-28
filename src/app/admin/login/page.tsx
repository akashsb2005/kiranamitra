"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isEnvConfigured } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEnvConfigured()) return;
    let active = true;
    async function checkAdminSession() {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active || !session?.user) return;
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_platform_admin")
          .eq("id", session.user.id)
          .maybeSingle();
        if (active && profile?.is_platform_admin) {
          window.location.replace("/admin");
        }
      } catch {
        // Stay on admin login
      }
    }
    checkAdminSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isEnvConfigured()) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) throw signInErr;
      if (!data.user) throw new Error("Sign in failed");

      // Verify platform admin role before letting user into /admin
      const { data: profile } = await supabase
        .from("profiles")
        .select("is_platform_admin")
        .eq("id", data.user.id)
        .maybeSingle();

      if (!profile?.is_platform_admin) {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error("Access denied. Invalid admin credentials.");
      }

      window.location.assign("/admin");
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen text-slate-100 flex flex-col items-center justify-center p-4"
      style={{
        backgroundImage:
          "radial-gradient(at 15% 15%, rgba(20, 184, 166, 0.25) 0px, transparent 48%), radial-gradient(at 85% 20%, rgba(99, 102, 241, 0.24) 0px, transparent 48%), linear-gradient(135deg, #020617 0%, #0f172a 55%, #090d16 100%)",
      }}
    >
      <div className="w-full max-w-sm card-3d-dark rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-indigo-500 text-slate-950 shadow-lg">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">Admin Portal</h1>
            <p className="text-xs text-slate-400">KiranaMitra Platform Operator</p>
          </div>
        </div>

        {error && (
          <div className="flex gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Admin Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yourdomain.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400 min-h-[44px]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400 min-h-[44px]"
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full bg-gradient-to-r from-teal-500 to-indigo-500 hover:from-teal-400 hover:to-indigo-400 text-slate-950 font-extrabold"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Enter Admin Command Center"}
          </Button>
        </form>

        <div className="border-t border-slate-800 pt-3 flex items-center justify-between text-xs">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
          <Link href="/login" className="text-teal-300 hover:underline">
            Shop Owner Login →
          </Link>
        </div>
      </div>
    </div>
  );
}
