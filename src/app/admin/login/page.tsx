"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Clock, ShieldAlert, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isEnvConfigured } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

interface PendingApproval {
  requestId: string;
  requestToken: string;
  deviceLabel: string;
  expiresAtMs: number;
}

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingApproval | null>(null);
  const [secsLeft, setSecsLeft] = useState(0);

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

  // Poll approval status while waiting for Primary Admin permission
  useEffect(() => {
    if (!pending) return;
    let active = true;

    const updateCountdown = () => {
      const left = Math.max(0, Math.floor((pending.expiresAtMs - Date.now()) / 1000));
      setSecsLeft(left);
    };
    updateCountdown();
    const tick = setInterval(updateCountdown, 1000);

    const poll = setInterval(async () => {
      try {
        const res = await fetch("/api/admin/login/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            request_id: pending.requestId,
            request_token: pending.requestToken,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { status?: string };
        if (!active) return;

        if (data.status === "approved") {
          clearInterval(poll);
          const completeRes = await fetch("/api/admin/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: email.trim(),
              password,
              request_id: pending.requestId,
              request_token: pending.requestToken,
            }),
          });
          const completeData = (await completeRes.json().catch(() => ({}))) as {
            error?: string;
          };
          if (!active) return;
          if (!completeRes.ok) {
            setPending(null);
            setError(completeData.error || "Could not complete approved login.");
            return;
          }
          window.location.assign("/admin");
        } else if (data.status === "denied") {
          clearInterval(poll);
          setPending(null);
          setPassword("");
          setError("Login denied by Primary Admin.");
        } else if (data.status === "expired" || data.status === "invalid") {
          clearInterval(poll);
          setPending(null);
          setError("Approval request expired. Please try again.");
        }
      } catch {
        // Retry silently on transient network blip
      }
    }, 3000);

    return () => {
      active = false;
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [email, password, pending]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isEnvConfigured()) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: string;
        request_id?: string;
        request_token?: string;
        device_label?: string;
        expires_at?: string;
        error?: string;
      };

      if (res.status === 202 && data.status === "approval_required" && data.request_id && data.request_token) {
        setPending({
          requestId: data.request_id,
          requestToken: data.request_token,
          deviceLabel: data.device_label || "New Device",
          expiresAtMs: data.expires_at ? new Date(data.expires_at).getTime() : Date.now() + 5 * 60_000,
        });
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || "Invalid admin credentials.");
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

        {pending ? (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-5 text-center space-y-3">
            <ShieldAlert className="h-9 w-9 text-amber-300 mx-auto animate-pulse" />
            <h2 className="text-sm font-extrabold text-white">
              Admin Approval Required
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              This is a new device (<strong className="text-amber-200">{pending.deviceLabel}</strong>).
              A security alert has been sent to the Primary Admin. Waiting for permission…
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/90 border border-slate-700 px-3 py-1 text-xs font-mono font-bold text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              {Math.floor(secsLeft / 60)}:{String(secsLeft % 60).padStart(2, "0")}
            </div>
            <button
              type="button"
              onClick={() => {
                setPending(null);
                setPassword("");
              }}
              className="block w-full rounded-xl border border-slate-700 bg-slate-900/80 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel Request
            </button>
          </div>
        ) : (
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
              {loading ? "Verifying..." : "Enter Admin Command Center"}
            </Button>
          </form>
        )}

        <div className="border-t border-slate-800 pt-3 flex items-center justify-between text-[11px] text-slate-500">
          <span>Approval-gated &amp; audit-logged</span>
          <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-300">
            <ArrowLeft className="h-3 w-3" /> Back
          </Link>
        </div>
      </div>
    </div>
  );
}
