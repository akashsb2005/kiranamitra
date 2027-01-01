"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Laptop,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";

export interface AdminLoginRequestRow {
  id: string;
  email: string;
  ip: string | null;
  device_label: string;
  status: "pending" | "approved" | "denied" | "consumed" | "expired";
  trust_device: boolean;
  created_at: string;
  expires_at: string;
  resolved_at: string | null;
}

export interface AdminTrustedDeviceRow {
  id: string;
  label: string;
  ip: string | null;
  created_at: string;
  last_used_at: string;
  is_current: boolean;
}

export function AdminSecurityPanel({
  onPendingCountChange,
}: {
  onPendingCountChange?: (count: number) => void;
}) {
  const [requests, setRequests] = useState<AdminLoginRequestRow[]>([]);
  const [devices, setDevices] = useState<AdminTrustedDeviceRow[]>([]);
  const [tableReady, setTableReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/login-requests", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load security logs");
      const reqList = (data.requests ?? []) as AdminLoginRequestRow[];
      setRequests(reqList);
      setDevices((data.devices ?? []) as AdminTrustedDeviceRow[]);
      setTableReady(data.tableReady !== false);
      onPendingCountChange?.(reqList.filter((r) => r.status === "pending").length);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange]);

  useEffect(() => {
    loadData();
    const t = setInterval(loadData, 6000);
    return () => clearInterval(t);
  }, [loadData]);

  async function decide(id: string, action: "approve" | "deny", trustDevice = false) {
    setBusyId(id);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/login-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, trust_device: trustDevice }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      setMsg(
        action === "approve"
          ? trustDevice
            ? "Approved & saved as a trusted device!"
            : "Approved for this single login!"
          : "Login attempt DENIED & blocked."
      );
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function revokeDevice(dev: AdminTrustedDeviceRow) {
    if (
      !window.confirm(
        `Revoke "${dev.label}"? That device will need your approval to log in again.`
      )
    ) {
      return;
    }
    setBusyId(dev.id);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/login-requests/${dev.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Could not revoke device");
      setMsg(`Revoked trusted device: ${dev.label}`);
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  const pendingList = requests.filter((r) => r.status === "pending");

  return (
    <div className="space-y-4">
      <div className="card-3d-dark rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-400" />
            Admin Login Approvals &amp; Trusted Devices
          </h3>
          <p className="text-xs text-slate-400">
            Unknown devices cannot enter /admin (even with your password!) until you tap Approve here.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {!tableReady && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs font-semibold text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Run migration <code>0023_admin_login_approvals.sql</code> in Supabase SQL Editor to activate device-approval protection.
          </span>
        </div>
      )}

      {err && (
        <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200">
          {err}
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
          {msg}
        </div>
      )}

      {/* Pending Approvals */}
      {pendingList.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
            Waiting for Your Permission ({pendingList.length})
          </p>
          {pendingList.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border-2 border-rose-400/60 bg-rose-950/40 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <p className="text-sm font-extrabold text-white flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-rose-400 animate-pulse" />
                    {r.device_label}
                  </p>
                  <p className="text-xs text-rose-200 font-mono mt-0.5">
                    {r.email} · IP: {r.ip || "unknown"}
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Requested: {new Date(r.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200 uppercase">
                  <Clock className="h-3 w-3" /> Pending
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => decide(r.id, "approve", false)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve Once
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => decide(r.id, "approve", true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-teal-500/20 border border-teal-400/50 px-3.5 py-2 text-xs font-bold text-teal-200 hover:bg-teal-500/30 cursor-pointer"
                >
                  <Laptop className="h-3.5 w-3.5" /> Approve &amp; Trust Device
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => decide(r.id, "deny", false)}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-rose-500 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" /> Deny &amp; Block
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Trusted Devices */}
      <div className="card-3d-dark rounded-3xl p-4 space-y-3">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-teal-300">
          Your Trusted Admin Devices ({devices.length})
        </h4>
        {devices.length === 0 ? (
          <p className="text-xs text-slate-400">
            No trusted devices registered yet — your next login registers this device as Primary.
          </p>
        ) : (
          <div className="divide-y divide-slate-800">
            {devices.map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white flex items-center gap-2">
                    <Laptop className="h-3.5 w-3.5 text-teal-300 shrink-0" />
                    <span className="truncate">{d.label}</span>
                    {d.is_current && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300 uppercase">
                        This Device
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    IP: {d.ip || "—"} · Last used:{" "}
                    {new Date(d.last_used_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => revokeDevice(d)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer shrink-0"
                >
                  <Trash2 className="h-3 w-3" /> Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Requests History */}
      <div className="card-3d-dark rounded-3xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
            Recent Login Approval History
          </h4>
        </div>
        {requests.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            No unknown-device login attempts yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {requests.slice(0, 15).map((r) => (
              <div key={r.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{r.device_label}</p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    IP: {r.ip || "—"} · {new Date(r.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase shrink-0 ${
                    r.status === "approved" || r.status === "consumed"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : r.status === "denied"
                      ? "bg-rose-500/20 text-rose-300"
                      : r.status === "pending"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-slate-700 text-slate-300"
                  }`}
                >
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
