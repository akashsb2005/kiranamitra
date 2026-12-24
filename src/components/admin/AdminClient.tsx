"use client";

import React, { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Shop } from "@/types/database";

export function AdminClient({ initialShops }: { initialShops: Shop[] }) {
  const [shops, setShops] = useState<Shop[]>(initialShops);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const counts = {
    total: shops.length,
    active: shops.filter((s) => s.subscription_status === "active").length,
    trialing: shops.filter((s) => s.subscription_status === "trialing").length,
    halted: shops.filter((s) =>
      ["past_due", "halted", "cancelled", "expired"].includes(s.subscription_status)
    ).length,
  };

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
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-teal-700" />
          <h1 className="text-xl font-extrabold text-slate-900">Platform Admin</h1>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-2xl font-extrabold">{counts.total}</p>
            <p className="text-xs text-slate-500">Total Shops</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-2xl font-extrabold text-emerald-700">{counts.active}</p>
            <p className="text-xs text-slate-500">Paid Active</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-2xl font-extrabold text-teal-700">{counts.trialing}</p>
            <p className="text-xs text-slate-500">14-Day Trial</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-2xl font-extrabold text-red-600">{counts.halted}</p>
            <p className="text-xs text-slate-500">Unpaid / Read-only</p>
          </div>
        </div>

        {msg && (
          <p className="rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-900">
            {msg}
          </p>
        )}

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-bold">Shop</th>
                <th className="px-4 py-3 font-bold">Phone</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Trial Ends</th>
                <th className="px-4 py-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shops.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{s.name}</p>
                    <p className="font-mono text-[10px] text-slate-400">/{s.slug}</p>
                  </td>
                  <td className="px-4 py-3">{s.phone}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold uppercase text-[10px]">
                      {s.subscription_status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {new Date(s.trial_ends_at).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3 flex gap-1.5 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === s.id}
                      onClick={() => updateShop(s.id, { extend_trial_days: 14 })}
                    >
                      +14d Trial
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === s.id}
                      onClick={() => updateShop(s.id, { subscription_status: "active" })}
                    >
                      Mark Active
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

