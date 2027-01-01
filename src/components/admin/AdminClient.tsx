"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  IndianRupee,
  LogOut,
  PauseCircle,
  PlayCircle,
  Search,
  ShieldCheck,
  Store,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/money";
import { PlatformPaymentPanel } from "@/components/admin/PlatformPaymentPanel";
import { RenewalsPanel } from "@/components/admin/RenewalsPanel";
import { AdminSecurityPanel } from "@/components/admin/AdminSecurityPanel";
import type { PlatformPaymentSettings } from "@/lib/platform-settings";
import type { Shop } from "@/types/database";

const PRICE_PER_SHOP = 199;

export interface AdminShopMember {
  user_id: string;
  role: "owner" | "staff";
  is_active: boolean;
  full_name: string;
  email: string;
  phone: string | null;
  last_sign_in_at: string | null;
  created_at: string;
}

export interface AdminShopDetail {
  shop: Shop;
  members: AdminShopMember[];
  metrics: {
    products: number;
    bills: number;
    orders: number;
    sales: number;
    profit: number;
    customers: number;
    udhaar_due: number;
    iot_bins: number;
  };
}

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  is_platform_admin: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  memberships: Array<{
    shop_name: string;
    shop_slug: string;
    role: "owner" | "staff";
    is_active: boolean;
  }>;
}

export interface AdminAuditRow {
  id: string;
  action: string;
  entity_type: string;
  shop_name: string | null;
  actor_email: string | null;
  meta: Record<string, unknown>;
  created_at: string;
}

export function AdminClient({
  initialShops,
  allUsers,
  auditLogs,
  initialPaymentSettings,
  initialPendingRenewals = 0,
  initialPendingApprovals = 0,
}: {
  initialShops: AdminShopDetail[];
  allUsers: AdminUserRow[];
  auditLogs: AdminAuditRow[];
  initialPaymentSettings: PlatformPaymentSettings;
  initialPendingRenewals?: number;
  initialPendingApprovals?: number;
}) {
  const [shops, setShops] = useState<AdminShopDetail[]>(initialShops);
  const [tab, setTab] = useState<"shops" | "renewals" | "security" | "users" | "payments" | "audit">("shops");
  const [pendingRenewals, setPendingRenewals] = useState(initialPendingRenewals);
  const [pendingApprovals, setPendingApprovals] = useState(initialPendingApprovals);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleAdminSignOut = useCallback(async (reason?: string) => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut({ scope: "global" });
    } catch {
      // Force redirect even if network fails
    }
    const qs = reason ? `?reason=${encodeURIComponent(reason)}` : "";
    window.location.replace(`/admin/login${qs}`);
  }, []);

  // Auto-lock Admin Portal after 30 minutes of inactivity (protects unattended phone/laptop)
  useEffect(() => {
    const IDLE_MS = 30 * 60 * 1000;
    const reset = () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        handleAdminSignOut("idle");
      }, IDLE_MS);
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [handleAdminSignOut]);

  // Poll every 8s for pending unknown-device admin login attempts across ALL tabs
  useEffect(() => {
    const check = () => {
      fetch("/api/admin/login-requests", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.ok && Array.isArray(d.requests)) {
            setPendingApprovals(
              d.requests.filter((x: { status?: string }) => x.status === "pending").length
            );
          }
        })
        .catch(() => {});
    };
    const t = setInterval(check, 8000);
    return () => clearInterval(t);
  }, []);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "trialing" | "unpaid">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const selected = useMemo(
    () => shops.find((s) => s.shop.id === selectedId) ?? null,
    [shops, selectedId]
  );

  const counts = useMemo(() => {
    const active = shops.filter((s) => s.shop.subscription_status === "active").length;
    const trialing = shops.filter((s) => s.shop.subscription_status === "trialing").length;
    const halted = shops.filter((s) =>
      ["past_due", "halted", "cancelled", "expired"].includes(s.shop.subscription_status)
    ).length;
    const gmv = shops.reduce((sum, s) => sum + s.metrics.sales, 0);
    return {
      total: shops.length,
      active,
      trialing,
      halted,
      mrr: active * PRICE_PER_SHOP,
      gmv,
      users: allUsers.length,
    };
  }, [shops, allUsers.length]);

  const filteredShops = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shops.filter((entry) => {
      const s = entry.shop;
      if (statusFilter === "active" && s.subscription_status !== "active") return false;
      if (statusFilter === "trialing" && s.subscription_status !== "trialing") return false;
      if (
        statusFilter === "unpaid" &&
        !["past_due", "halted", "cancelled", "expired"].includes(s.subscription_status)
      )
        return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        entry.members.some((m) => m.email.toLowerCase().includes(q) || m.full_name.toLowerCase().includes(q))
      );
    });
  }, [shops, query, statusFilter]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        (u.phone?.toLowerCase().includes(q) ?? false) ||
        u.memberships.some((m) => m.shop_name.toLowerCase().includes(q))
    );
  }, [allUsers, query]);

  async function updateShop(id: string, body: Record<string, unknown>, label: string) {
    setBusy(id);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/shops/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setShops((prev) =>
        prev.map((entry) =>
          entry.shop.id === id ? { ...entry, shop: data.shop as Shop } : entry
        )
      );
      setMsg(label);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      className="relative min-h-screen overflow-x-clip text-slate-100 p-4 md:p-8"
      style={{
        backgroundImage:
          "radial-gradient(at 15% 15%, rgba(20, 184, 166, 0.25) 0px, transparent 48%), radial-gradient(at 85% 20%, rgba(99, 102, 241, 0.24) 0px, transparent 48%), linear-gradient(135deg, #020617 0%, #0f172a 55%, #090d16 100%)",
      }}
    >
      <div className="relative z-10 mx-auto max-w-6xl space-y-5 scene-3d">
        {/* Header */}
        <header className="card-3d-dark rounded-3xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-indigo-500 text-slate-950 shadow-lg">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                KiranaMitra Admin Command Center
              </h1>
              <p className="text-xs text-slate-400">
                Full shop control, owner &amp; staff login details, GMV, subscriptions &amp; audit logs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-fit">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" /> Shop App
            </Link>
            <button
              type="button"
              onClick={() => handleAdminSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </header>

        {/* Global Security Alert Banner (shows on every tab when someone requests login) */}
        {pendingApprovals > 0 && tab !== "security" && (
          <div className="rounded-2xl border-2 border-rose-400 bg-rose-950/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-pulse">
            <p className="text-xs sm:text-sm font-extrabold text-rose-100">
              {pendingApprovals} unknown device(s) waiting for your permission to enter /admin!
            </p>
            <button
              type="button"
              onClick={() => setTab("security")}
              className="rounded-xl bg-rose-500 px-3.5 py-1.5 text-xs font-black text-white hover:bg-rose-400 cursor-pointer"
            >
              Review &amp; Approve / Deny →
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="card-3d-dark rounded-2xl p-3.5">
            <Store className="h-4 w-4 text-teal-300" />
            <p className="mt-2 text-2xl font-extrabold text-white">{counts.total}</p>
            <p className="text-[11px] text-slate-400">Total Shops</p>
          </div>
          <div className="card-3d-dark rounded-2xl p-3.5">
            <Users className="h-4 w-4 text-indigo-300" />
            <p className="mt-2 text-2xl font-extrabold text-indigo-300">{counts.users}</p>
            <p className="text-[11px] text-slate-400">Total Logins</p>
          </div>
          <div className="card-3d-dark rounded-2xl p-3.5">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            <p className="mt-2 text-2xl font-extrabold text-emerald-400">{counts.active}</p>
            <p className="text-[11px] text-slate-400">Paid Active</p>
          </div>
          <div className="card-3d-dark rounded-2xl p-3.5">
            <Clock className="h-4 w-4 text-cyan-300" />
            <p className="mt-2 text-2xl font-extrabold text-cyan-300">{counts.trialing}</p>
            <p className="text-[11px] text-slate-400">3d Trial</p>
          </div>
          <div className="card-3d-dark rounded-2xl p-3.5">
            <Activity className="h-4 w-4 text-rose-400" />
            <p className="mt-2 text-2xl font-extrabold text-rose-400">{counts.halted}</p>
            <p className="text-[11px] text-slate-400">Read-Only</p>
          </div>
          <div className="card-3d-dark rounded-2xl p-3.5">
            <IndianRupee className="h-4 w-4 text-amber-300" />
            <p className="mt-2 text-2xl font-extrabold text-amber-300">
              {formatINR(counts.mrr, false)}
            </p>
            <p className="text-[11px] text-slate-400">
              MRR · GMV {formatINR(counts.gmv, false)}
            </p>
          </div>
        </div>

        {/* Navigation Tabs + Search */}
        <div className="card-3d-dark rounded-2xl p-3.5 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["shops", `Shops (${shops.length})`],
                ["renewals", pendingRenewals > 0 ? `Renewals (${pendingRenewals} new)` : "Renewals"],
                ["security", pendingApprovals > 0 ? `Security (${pendingApprovals} ALERT)` : "Security"],
                ["users", `All Logins (${allUsers.length})`],
                ["payments", "Payment QR"],
                ["audit", `Audit Logs (${auditLogs.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === k
                    ? "bg-teal-500 text-slate-950"
                    : k === "security" && pendingApprovals > 0
                    ? "bg-rose-600 text-white animate-pulse"
                    : k === "renewals" && pendingRenewals > 0
                    ? "bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/30"
                    : "bg-slate-800/70 text-slate-300 hover:bg-slate-700/70"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 gap-2 max-w-lg">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search shop, owner email, phone..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 min-h-[38px]"
              />
            </div>
            {tab === "shops" && (
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | "active" | "trialing" | "unpaid")
                }
                className="rounded-xl border border-slate-700 bg-slate-900/90 px-2.5 text-xs text-slate-200"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="trialing">Trial</option>
                <option value="unpaid">Unpaid</option>
              </select>
            )}
          </div>
        </div>

        {msg && (
          <div className="rounded-xl border border-teal-400/40 bg-teal-500/15 px-4 py-2.5 text-xs font-semibold text-teal-200">
            {msg}
          </div>
        )}

        {/* TAB 1: SHOPS */}
        {tab === "shops" && (
          <div className="card-3d-dark rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-900/70 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3 font-bold">Shop &amp; Owner Login</th>
                    <th className="px-4 py-3 font-bold">Last Login</th>
                    <th className="px-4 py-3 font-bold">Activity</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold">Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredShops.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-500">
                        No matching shops found.
                      </td>
                    </tr>
                  ) : (
                    filteredShops.map((entry) => {
                      const s = entry.shop;
                      const owner = entry.members.find((m) => m.role === "owner") ?? entry.members[0];
                      return (
                        <tr key={s.id} className="hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <p className="font-bold text-white flex items-center gap-1.5">
                              {s.name}
                              {!s.is_active && (
                                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] text-rose-300">
                                  SUSPENDED
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-teal-300">{owner?.email ?? "No owner"}</p>
                            <p className="text-[10px] text-slate-400">
                              Ph: {s.phone} ·{" "}
                              <Link
                                href={`/s/${s.slug}`}
                                target="_blank"
                                className="text-slate-300 underline"
                              >
                                /s/{s.slug}
                              </Link>
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-300 text-[11px]">
                            {owner?.last_sign_in_at
                              ? new Date(owner.last_sign_in_at).toLocaleString("en-IN")
                              : "Never"}
                            <p className="text-[10px] text-slate-500">
                              {entry.members.length} login(s)
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[11px] text-slate-300">
                            <p className="font-bold text-emerald-300">
                              {formatINR(entry.metrics.sales, false)} sales
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {entry.metrics.products} items · {entry.metrics.bills} bills ·{" "}
                              {entry.metrics.orders} orders
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 font-bold uppercase text-[10px] ${
                                s.subscription_status === "active"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : s.subscription_status === "trialing"
                                  ? "bg-cyan-500/20 text-cyan-300"
                                  : "bg-rose-500/20 text-rose-300"
                              }`}
                            >
                              {s.subscription_status}
                            </span>
                            <p className="mt-1 text-[10px] text-slate-500">
                              Trial: {new Date(s.trial_ends_at).toLocaleDateString("en-IN")}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setSelectedId(s.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-teal-500/20 border border-teal-400/40 px-2.5 py-1.5 text-[11px] font-bold text-teal-200 hover:bg-teal-500/30"
                              >
                                <Eye className="h-3.5 w-3.5" /> Details
                              </button>
                              <button
                                type="button"
                                disabled={busy === s.id}
                                onClick={() =>
                                  updateShop(
                                    s.id,
                                    { extend_trial_days: 3 },
                                    `Extended ${s.name} trial by +3 days.`
                                  )
                                }
                                className="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200"
                              >
                                +3d
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: RENEWAL SCREENSHOTS */}
        {tab === "renewals" && (
          <RenewalsPanel
            onPendingCountChange={setPendingRenewals}
            onShopActivated={(updatedShop) => {
              setShops((prev) =>
                prev.map((item) =>
                  item.shop.id === updatedShop.id ? { ...item, shop: updatedShop } : item
                )
              );
            }}
          />
        )}

        {/* TAB: SECURITY & LOGIN APPROVALS */}
        {tab === "security" && (
          <AdminSecurityPanel onPendingCountChange={setPendingApprovals} />
        )}

        {/* TAB 2: ALL LOGINS / USERS */}
        {tab === "users" && (
          <div className="card-3d-dark rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-900/70 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3 font-bold">User</th>
                    <th className="px-4 py-3 font-bold">Email / Phone</th>
                    <th className="px-4 py-3 font-bold">Shops &amp; Role</th>
                    <th className="px-4 py-3 font-bold">Last Sign In</th>
                    <th className="px-4 py-3 font-bold">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-bold text-white">
                        {u.full_name}{" "}
                        {u.is_platform_admin && (
                          <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-300">
                            ADMIN
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-teal-300">{u.email}</p>
                        {u.phone && <p className="text-[10px] text-slate-400">{u.phone}</p>}
                      </td>
                      <td className="px-4 py-3">
                        {u.memberships.length === 0 ? (
                          <span className="text-slate-500">No shop yet</span>
                        ) : (
                          u.memberships.map((m, i) => (
                            <div key={i} className="text-[11px]">
                              <span className="font-semibold text-slate-200">{m.shop_name}</span>{" "}
                              <span className="uppercase text-[9px] text-cyan-300">({m.role})</span>
                            </div>
                          ))
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-300 text-[11px]">
                        {u.last_sign_in_at
                          ? new Date(u.last_sign_in_at).toLocaleString("en-IN")
                          : "Never"}
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-[11px]">
                        {new Date(u.created_at).toLocaleDateString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: ADMIN-ONLY PAYMENT QR & UPI SETTINGS */}
        {tab === "payments" && (
          <PlatformPaymentPanel initialSettings={initialPaymentSettings} />
        )}

        {/* TAB 4: AUDIT LOGS */}
        {tab === "audit" && (
          <div className="card-3d-dark rounded-3xl divide-y divide-slate-800/80 overflow-hidden">
            {auditLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No audit events yet.</p>
            ) : (
              auditLogs.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div>
                    <p className="font-bold text-white">
                      {a.action}{" "}
                      {a.shop_name && <span className="text-teal-300">· {a.shop_name}</span>}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Actor: {a.actor_email ?? "system"}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(a.created_at).toLocaleString("en-IN")}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* SHOP FULL DETAILS & CONTROL MODAL */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-5 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">{selected.shop.name}</h2>
                <p className="text-xs text-teal-300">
                  /s/{selected.shop.slug} · Ph: {selected.shop.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-xl bg-slate-800/80 p-3">
                <p className="text-slate-400">Sales</p>
                <p className="text-base font-extrabold text-emerald-400">
                  {formatINR(selected.metrics.sales, false)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-3">
                <p className="text-slate-400">Est. Profit</p>
                <p className="text-base font-extrabold text-teal-300">
                  {formatINR(selected.metrics.profit, false)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-3">
                <p className="text-slate-400">Udhaar Due</p>
                <p className="text-base font-extrabold text-rose-400">
                  {formatINR(selected.metrics.udhaar_due, false)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-3">
                <p className="text-slate-400">Items / Bins</p>
                <p className="text-base font-extrabold text-white">
                  {selected.metrics.products} / {selected.metrics.iot_bins}
                </p>
              </div>
            </div>

            {/* Business Info */}
            <div className="rounded-2xl bg-slate-800/60 p-4 text-xs space-y-1.5">
              <h3 className="font-bold text-slate-200 uppercase text-[10px] tracking-wider">
                Shop Information
              </h3>
              <p>Address: {selected.shop.address || "—"}, {selected.shop.city || "—"} {selected.shop.pincode || ""}</p>
              <p>UPI ID: <span className="font-mono text-teal-300">{selected.shop.upi_id || "—"}</span></p>
              <p>GSTIN: {selected.shop.gstin || "—"} · GST Inclusive: {selected.shop.gst_inclusive === false ? "No" : "Yes"}</p>
              <p>Language: {selected.shop.default_locale.toUpperCase()} · Theme: {selected.shop.theme_preset || "fresh_teal"}</p>
              <p>Public QR Orders: {selected.shop.accept_public_orders ? "ON" : "PAUSED"} · Delivery: {selected.shop.allow_delivery ? "ON" : "OFF"}</p>
              <p>Razorpay Sub ID: <span className="font-mono text-slate-300">{selected.shop.razorpay_subscription_id || "None"}</span></p>
            </div>

            {/* Owner & Staff Logins */}
            <div className="rounded-2xl bg-slate-800/60 p-4 text-xs space-y-2">
              <h3 className="font-bold text-slate-200 uppercase text-[10px] tracking-wider">
                Owner &amp; Staff Logins ({selected.members.length})
              </h3>
              <div className="divide-y divide-slate-700/70">
                {selected.members.map((m) => (
                  <div key={m.user_id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-white">
                        {m.full_name}{" "}
                        <span className="uppercase text-[9px] text-cyan-300">({m.role})</span>
                      </p>
                      <p className="text-teal-300">{m.email}</p>
                    </div>
                    <div className="text-right text-[10px] text-slate-400">
                      <p>Last login: {m.last_sign_in_at ? new Date(m.last_sign_in_at).toLocaleString("en-IN") : "Never"}</p>
                      <p>{m.is_active ? "Active" : "Disabled"}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Admin Controls */}
            <div className="space-y-2">
              <h3 className="font-bold text-slate-200 uppercase text-[10px] tracking-wider">
                Admin Controls
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy === selected.shop.id}
                  onClick={() => updateShop(selected.shop.id, { extend_trial_days: 3 }, "Extended trial +3 days.")}
                  className="rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-3 py-2 text-xs font-bold text-cyan-200"
                >
                  +3d Free Trial
                </button>
                <button
                  type="button"
                  disabled={busy === selected.shop.id}
                  onClick={() => updateShop(selected.shop.id, { activate_days: 30 }, "Activated for 30 days.")}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-2 text-xs font-bold text-emerald-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Activate +30d
                </button>
                <button
                  type="button"
                  disabled={busy === selected.shop.id}
                  onClick={() => {
                    if (!window.confirm(`Mark "${selected.shop.name}" as Read-Only?`)) return;
                    updateShop(
                      selected.shop.id,
                      { subscription_status: "past_due" },
                      "Marked past due (read-only)."
                    );
                  }}
                  className="rounded-xl bg-amber-500/20 border border-amber-400/40 px-3 py-2 text-xs font-bold text-amber-200"
                >
                  Mark Read-Only
                </button>
                <button
                  type="button"
                  disabled={busy === selected.shop.id}
                  onClick={() =>
                    updateShop(
                      selected.shop.id,
                      { accept_public_orders: !selected.shop.accept_public_orders },
                      selected.shop.accept_public_orders ? "Paused QR orders." : "Resumed QR orders."
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-800 border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200"
                >
                  {selected.shop.accept_public_orders ? (
                    <><PauseCircle className="h-3.5 w-3.5" /> Pause QR Orders</>
                  ) : (
                    <><PlayCircle className="h-3.5 w-3.5" /> Resume QR Orders</>
                  )}
                </button>
                <button
                  type="button"
                  disabled={busy === selected.shop.id}
                  onClick={() => {
                    if (
                      selected.shop.is_active &&
                      !window.confirm(`Deactivate "${selected.shop.name}"? Their data stays safe.`)
                    ) {
                      return;
                    }
                    updateShop(
                      selected.shop.id,
                      { is_active: !selected.shop.is_active },
                      selected.shop.is_active ? "Shop suspended." : "Shop reactivated."
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-2 text-xs font-bold text-rose-200"
                >
                  <Ban className="h-3.5 w-3.5" />
                  {selected.shop.is_active ? "Suspend Shop" : "Reactivate Shop"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
