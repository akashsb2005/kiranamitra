"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import type { Shop } from "@/types/database";

export interface AdminRenewalProof {
  id: string;
  shop_id: string;
  shop_name: string;
  shop_slug: string;
  shop_phone: string;
  shop_status: string;
  amount_inr: number;
  utr_ref: string | null;
  signed_url: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export function RenewalsPanel({
  onShopActivated,
  onPendingCountChange,
}: {
  onShopActivated?: (shop: Shop) => void;
  onPendingCountChange?: (count: number) => void;
}) {
  const [proofs, setProofs] = useState<AdminRenewalProof[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableReady, setTableReady] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [viewer, setViewer] = useState<AdminRenewalProof | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminRenewalProof | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const loadProofs = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/admin/renewals", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load renewals");
      const list = (data.proofs ?? []) as AdminRenewalProof[];
      setProofs(list);
      setTableReady(data.tableReady !== false);
      onPendingCountChange?.(list.filter((p) => p.status === "pending").length);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load renewal screenshots");
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange]);

  useEffect(() => {
    loadProofs();
  }, [loadProofs]);

  async function reviewProof(
    proof: AdminRenewalProof,
    action: "approve" | "reject",
    adminNote?: string
  ) {
    setBusyId(proof.id);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/renewals/${proof.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          admin_note: adminNote?.trim() || undefined,
          activate_days: 30,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      setProofs((prev) => {
        const next = prev.map((p) =>
          p.id === proof.id
            ? {
                ...p,
                status: data.status as "approved" | "rejected",
                admin_note: adminNote?.trim() || null,
                reviewed_at: data.reviewed_at,
                shop_status: action === "approve" ? "active" : p.shop_status,
              }
            : p
        );
        onPendingCountChange?.(next.filter((p) => p.status === "pending").length);
        return next;
      });

      if (action === "approve" && data.shop) {
        onShopActivated?.(data.shop as Shop);
      }

      setMsg(
        action === "approve"
          ? `Approved ${proof.shop_name}! Plan activated for +30 days.`
          : `Rejected screenshot from ${proof.shop_name}.`
      );
      setRejectTarget(null);
      setRejectNote("");
      if (viewer?.id === proof.id) setViewer(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to update proof");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card-3d-dark rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-white">
            Shop Renewal Payment Screenshots
          </h3>
          <p className="text-xs text-slate-400">
            Verify that ₹199 actually reached your bank / GPay app before clicking Approve (+30d).
          </p>
        </div>
        <button
          type="button"
          onClick={loadProofs}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {!tableReady && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs font-semibold text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Run migration <code>0022_subscription_payment_proofs.sql</code> in Supabase SQL Editor to enable in-app renewal screenshots.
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

      {loading ? (
        <div className="card-3d-dark rounded-3xl p-10 text-center text-xs text-slate-400">
          Loading renewal screenshots...
        </div>
      ) : proofs.length === 0 ? (
        <div className="card-3d-dark rounded-3xl p-10 text-center text-xs text-slate-400">
          No renewal payment screenshots submitted yet.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {proofs.map((p) => (
            <div
              key={p.id}
              className="card-3d-dark rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-white truncate">
                    {p.shop_name}
                  </p>
                  <p className="text-[11px] text-teal-300 font-mono">
                    /s/{p.shop_slug} · Ph: {p.shop_phone}
                  </p>
                  <p className="mt-1 text-xs font-bold text-amber-300">
                    ₹{p.amount_inr}{" "}
                    {p.utr_ref && (
                      <span className="font-mono text-[11px] text-slate-300">
                        · UTR: {p.utr_ref}
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Submitted: {new Date(p.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase shrink-0 ${
                    p.status === "approved"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : p.status === "rejected"
                      ? "bg-rose-500/20 text-rose-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {p.status === "approved" ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : p.status === "rejected" ? (
                    <XCircle className="h-3 w-3" />
                  ) : (
                    <Clock className="h-3 w-3" />
                  )}
                  {p.status}
                </span>
              </div>

              {p.admin_note && (
                <p className="rounded-xl bg-slate-800/80 px-3 py-1.5 text-[11px] text-slate-200">
                  Admin note: {p.admin_note}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewer(p)}
                  disabled={!p.signed_url}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View Screenshot
                </button>
                {p.status === "pending" && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => reviewProof(p, "approve")}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve +30d
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => {
                        setRejectTarget(p);
                        setRejectNote("");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full-Screen Private Screenshot Modal */}
      {viewer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-4 space-y-3 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-white">{viewer.shop_name}</h4>
                <p className="text-[11px] text-amber-300 font-bold">
                  ₹{viewer.amount_inr} {viewer.utr_ref ? `· UTR: ${viewer.utr_ref}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewer(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {viewer.signed_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={viewer.signed_url}
                alt={`Renewal screenshot for ${viewer.shop_name}`}
                className="max-h-[65vh] w-full rounded-2xl bg-black object-contain"
              />
            )}
            <p className="text-[11px] text-amber-200 text-center">
              Always confirm ₹{viewer.amount_inr} arrived in your GPay / bank app before approving.
            </p>
            {viewer.status === "pending" && (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyId === viewer.id}
                  onClick={() => reviewProof(viewer, "approve")}
                  className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  Approve &amp; Activate +30d
                </button>
                <button
                  type="button"
                  disabled={busyId === viewer.id}
                  onClick={() => {
                    setRejectTarget(viewer);
                    setRejectNote("");
                    setViewer(null);
                  }}
                  className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-4 py-2.5 text-xs font-bold text-rose-200 cursor-pointer"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-5 space-y-3 shadow-2xl">
            <h4 className="text-sm font-extrabold text-white">
              Reject Screenshot · {rejectTarget.shop_name}
            </h4>
            <p className="text-xs text-slate-400">
              Optional reason shown to the shop owner:
            </p>
            <input
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="e.g. Payment not received yet in bank"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white placeholder:text-slate-500"
            />
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="flex-1 rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() => reviewProof(rejectTarget, "reject", rejectNote)}
                className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-extrabold text-white hover:bg-rose-500 cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
