"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Clock,
  IndianRupee,
  Search,
  ShieldCheck,
  Store,
  TrendingUp,
} from "lucide-react";
import { formatINR } from "@/lib/money";
import type { Shop } from "@/types/database";

const PRICE_PER_SHOP = 299;

export function AdminClient({ initialShops }: { initialShops: Shop[] }) {
  const [shops, setShops] = useState<Shop[]>(initialShops);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "trialing" | "unpaid">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const counts = useMemo(() => {
    const active = shops.filter((s) => s.subscription_status === "active").length;
    const trialing = shops.filter((s) => s.subscription_status === "trialing").length;
    const halted = shops.filter((s) =>
      ["past_due", "halted", "cancelled", "expired"].includes(s.subscription_status)
    ).length;
    return { total: shops.length, active, trialing, halted, mrr: active * PRICE_PER_SHOP };
  }, [shops]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shops.filter((s) => {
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
        s.phone.toLowerCase().includes(q)
      );
    });
  }, [shops, query, statusFilter]);

  async function updateShop(id: string, body: Record<string, unknown>) {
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
      setShops((prev) => prev.map((s) => (s.id === id ? (data.shop as Shop) : s)));
      setMsg("Updated shop subscription state.");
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
          "radial-gradient(at 15% 15%, rgba(20, 184, 166, 0.28) 0px, transparent 48%), radial-gradient(at 85% 20%, rgba(99, 102, 241, 0.28) 0px, transparent 48%), radial-gradient(at 50% 95%, rgba(245, 158, 11, 0.16) 0px, transparent 45%), linear-gradient(135deg, #020617 0%, #0f172a 55%, #090d16 100%)",
      }}
    >
      {/* 3D Floating Depth Orbs */}
      <div
        aria-hidden
        className="ambient-orb fixed -top-24 -left-24 h-96 w-96 rounded-full bg-teal-500/20 blur-3xl"
      />
      <div
        aria-hidden
        className="ambient-orb fixed bottom-0 -right-24 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl"
        style={{ animationDelay: "-6s" }}
      />

      <div className="relative z-10 mx-auto max-w-6xl space-y-6 scene-3d">
        {/* Header */}
        <header className="card-3d-dark rounded-3xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-indigo-500 text-slate-950 shadow-lg shadow-teal-500/30">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                KiranaMitra Command Center
              </h1>
              <p className="text-xs text-slate-400">
                Multi-tenant SaaS operator dashboard · ₹{PRICE_PER_SHOP}/month per shop
              </p>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700/70 w-fit"
          >
            <ArrowLeft className="h-4 w-4" /> Shop App
          </Link>
        </header>

        {/* 3D KPI Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="card-3d-dark rounded-2xl p-4">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-teal-300">
              <Store className="h-4 w-4" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-white">{counts.total}</p>
            <p className="text-xs text-slate-400">Total Shops</p>
          </div>

          <div className="card-3d-dark rounded-2xl p-4">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <TrendingUp className="h-4 w-4" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-emerald-400">{counts.active}</p>
            <p className="text-xs text-slate-400">Paid Active</p>
          </div>

          <div className="card-3d-dark rounded-2xl p-4">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <Clock className="h-4 w-4" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-cyan-300">{counts.trialing}</p>
            <p className="text-xs text-slate-400">14-Day Trial</p>
          </div>

          <div className="card-3d-dark rounded-2xl p-4">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Activity className="h-4 w-4" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-rose-400">{counts.halted}</p>
            <p className="text-xs text-slate-400">Read-Only / Unpaid</p>
          </div>

          <div className="col-span-2 lg:col-span-1 card-3d-dark rounded-2xl p-4 border-teal-500/30">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <IndianRupee className="h-4 w-4" />
            </div>
            <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-amber-300">
              {formatINR(counts.mrr, false)}
            </p>
            <p className="text-xs text-slate-400">Est. Monthly MRR</p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="card-3d-dark rounded-2xl p-3.5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shop name, slug or phone..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-500 min-h-[40px]"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {(
              [
                ["all", "All"],
                ["active", "Active"],
                ["trialing", "Trial"],
                ["unpaid", "Unpaid"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  statusFilter === k
                    ? "bg-teal-500 text-slate-950 shadow-sm shadow-teal-400/30"
                    : "bg-slate-800/70 text-slate-300 hover:bg-slate-700/70"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {msg && (
          <div className="rounded-xl border border-teal-400/40 bg-teal-500/15 px-4 py-2.5 text-xs font-semibold text-teal-200">
            {msg}
          </div>
        )}

        {/* Shops Table */}
        <div className="card-3d-dark rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/70 text-slate-400 uppercase tracking-wide text-[10px]">
                <tr>
                  <th className="px-4 py-3.5 font-bold">Shop</th>
                  <th className="px-4 py-3.5 font-bold">Phone</th>
                  <th className="px-4 py-3.5 font-bold">Status</th>
                  <th className="px-4 py-3.5 font-bold">Trial Ends</th>
                  <th className="px-4 py-3.5 font-bold">Theme</th>
                  <th className="px-4 py-3.5 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      No matching shops found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => (
                    <tr
                      key={s.id}
                      className="hover:bg-slate-800/40 transition"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-white">{s.name}</p>
                        <Link
                          href={`/s/${s.slug}`}
                          target="_blank"
                          className="font-mono text-[10px] text-teal-400 hover:underline"
                        >
                          /s/{s.slug}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-slate-300">{s.phone}</td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 font-bold uppercase text-[10px] ${
                            s.subscription_status === "active"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : s.subscription_status === "trialing"
                              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                              : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          }`}
                        >
                          {s.subscription_status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-300">
                        {new Date(s.trial_ends_at).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[10px] text-slate-400">
                        {s.theme_preset || "fresh_teal"}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={busy === s.id}
                            onClick={() => updateShop(s.id, { extend_trial_days: 14 })}
                            className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-400 disabled:opacity-40"
                          >
                            +14d Trial
                          </button>
                          <button
                            type="button"
                            disabled={busy === s.id}
                            onClick={() => updateShop(s.id, { subscription_status: "active" })}
                            className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                          >
                            Activate
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
