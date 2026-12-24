"use client";

import React, { useCallback, useEffect, useState } from "react";
import { UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface StaffRow {
  id: string;
  user_id: string;
  role: "owner" | "staff";
  is_active: boolean;
  full_name: string;
  phone: string | null;
}

export function StaffSection({
  shopId,
  isWritable,
}: {
  shopId: string;
  isWritable: boolean;
}) {
  const [members, setMembers] = useState<StaffRow[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/staff?shop_id=${shopId}`);
    if (res.ok) {
      const data = await res.json();
      setMembers(data.members ?? []);
    }
  }, [shopId]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shop_id: shopId, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add staff");
      setEmail("");
      setMsg("Staff member added!");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  async function toggleActive(m: StaffRow) {
    await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shop_id: shopId, member_id: m.id, is_active: !m.is_active }),
    });
    await load();
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-teal-700" />
        <h3 className="text-sm font-bold text-slate-900">Staff Members</h3>
      </div>

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <Input
          placeholder="staff@example.com (must sign up first)"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" disabled={loading || !isWritable} className="shrink-0">
          <UserPlus className="h-4 w-4" />
          <span>{loading ? "Adding..." : "Add Staff"}</span>
        </Button>
      </form>

      {err && <p className="text-xs font-medium text-red-600">{err}</p>}
      {msg && <p className="text-xs font-medium text-teal-700">{msg}</p>}

      <div className="divide-y divide-slate-100">
        {members.map((m) => (
          <div key={m.id} className="flex items-center justify-between py-2.5 text-xs">
            <div>
              <p className="font-bold text-slate-900">{m.full_name}</p>
              <p className="text-slate-500 uppercase text-[10px]">
                {m.role} · {m.is_active ? "Active" : "Disabled"}
              </p>
            </div>
            {m.role === "staff" && (
              <Button size="sm" variant="outline" onClick={() => toggleActive(m)}>
                {m.is_active ? "Disable" : "Enable"}
              </Button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

