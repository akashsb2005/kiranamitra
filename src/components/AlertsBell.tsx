"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/provider";
import { isEnvConfigured } from "@/lib/utils";
import type { AlertRow } from "@/types/database";

export function AlertsBell({ shopId }: { shopId: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);

  const unreadCount = alerts.filter((a) => !a.is_read).length;

  useEffect(() => {
    if (!isEnvConfigured()) return;
    const supabase = createClient();

    supabase
      .from("alerts")
      .select("*")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setAlerts(data as AlertRow[]);
      });

    const channel = supabase
      .channel(`alerts-${shopId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "alerts",
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          const row = payload.new as AlertRow;
          setAlerts((prev) => [row, ...prev.filter((a) => a.id !== row.id)].slice(0, 20));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [shopId]);

  async function markRead(id: string) {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: true } : a)));
    if (!isEnvConfigured()) return;
    const supabase = createClient();
    await supabase.from("alerts").update({ is_read: true }).eq("id", id).eq("shop_id", shopId);
  }

  async function markAllRead() {
    setAlerts((prev) => prev.map((a) => ({ ...a, is_read: true })));
    if (!isEnvConfigured()) return;
    const supabase = createClient();
    await supabase
      .from("alerts")
      .update({ is_read: true })
      .eq("shop_id", shopId)
      .eq("is_read", false);
  }

  function formatAlert(a: AlertRow): string {
    const params: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(a.payload || {})) {
      if (typeof v === "string" || typeof v === "number") params[k] = v;
    }
    return t(a.title_key, params);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Alerts"
        className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 min-h-[38px] min-w-[38px] inline-flex items-center justify-center"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
            <span className="text-xs font-bold text-slate-900">
              Alerts ({unreadCount} unread)
            </span>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Read all
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {alerts.length === 0 ? (
              <p className="p-5 text-center text-xs text-slate-400">No alerts yet.</p>
            ) : (
              alerts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => markRead(a.id)}
                  className={`w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition ${
                    a.is_read ? "opacity-60" : "bg-teal-50/40"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900">{formatAlert(a)}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {new Date(a.created_at).toLocaleString("en-IN")}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

