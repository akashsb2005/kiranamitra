"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Copy, Cpu, Plus, Scale, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatQty } from "@/lib/money";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { IotDevice, Product } from "@/types/database";

export function IotClient({
  shopId,
  isOwner,
  isWritable,
  initialDevices,
  products,
}: {
  shopId: string;
  isOwner: boolean;
  isWritable: boolean;
  initialDevices: IotDevice[];
  products: Pick<Product, "id" | "name" | "unit">[];
}) {
  const [devices, setDevices] = useState<IotDevice[]>(initialDevices);
  const [modalOpen, setModalOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [deviceCode, setDeviceCode] = useState("");
  const [productId, setProductId] = useState("");
  const [tareKg, setTareKg] = useState("1.0");
  const [maxKg, setMaxKg] = useState("25");
  const [lowKg, setLowKg] = useState("5");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [provisionedSecret, setProvisionedSecret] = useState<{
    code: string;
    secret: string;
    topic: string;
  } | null>(null);

  // Realtime updates when bins report new weights
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`iot-${shopId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "iot_devices",
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          const updated = payload.new as IotDevice;
          setDevices((prev) =>
            prev.map((d) => (d.id === updated.id ? { ...d, ...updated } : d))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [shopId]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/iot/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shopId,
          label: label.trim(),
          device_code: deviceCode.trim().toUpperCase(),
          product_id: productId || null,
          tare_weight_kg: Number(tareKg) || 0,
          max_capacity_kg: maxKg ? Number(maxKg) : null,
          low_weight_threshold_kg: Number(lowKg) || 5,
          calibration_factor: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not register device");

      setDevices((prev) => [data.device as IotDevice, ...prev]);
      setProvisionedSecret({
        code: (data.device as IotDevice).device_code,
        secret: data.device_secret_once,
        topic: data.mqtt_topic,
      });
      setModalOpen(false);
      setLabel("");
      setDeviceCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Storage Bin IoT</h2>
          <p className="text-xs text-slate-500">ESP32 + HX711 live low-stock monitoring over MQTT.</p>
        </div>
        {isOwner && (
          <Button onClick={() => setModalOpen(true)} disabled={!isWritable}>
            <Plus className="h-4 w-4" /> Register Bin
          </Button>
        )}
      </div>

      {/* Legal metrology warning */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
        <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
        <p>
          <strong>Inventory Alerts Only — NOT for Customer Billing.</strong> These bin
          load-cell sensors are designed solely to alert you when storage drums run low.
          Never use them to weigh goods sold directly to customers.
        </p>
      </div>

      {provisionedSecret && (
        <div className="rounded-2xl border-2 border-teal-700 bg-teal-50 p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-bold text-teal-900">
              Device Token for {provisionedSecret.code} (shown ONCE!)
            </p>
            <button type="button" onClick={() => setProvisionedSecret(null)}>
              <X className="h-4 w-4 text-teal-800" />
            </button>
          </div>
          <p className="text-teal-900">
            Save this token in your ESP32 firmware or simulator. We only store its SHA-256 hash.
          </p>
          <div className="flex items-center gap-2 rounded-lg bg-white border border-teal-200 px-3 py-2 font-mono break-all">
            <span className="flex-1">{provisionedSecret.secret}</span>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(provisionedSecret.secret)}
              className="text-teal-700 shrink-0"
            >
              <Copy className="h-4 w-4" />
            </button>
          </div>
          <p className="font-mono text-[11px] text-slate-600">
            MQTT Topic: {provisionedSecret.topic}
          </p>
        </div>
      )}

      {devices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Cpu className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-2 text-sm font-bold text-slate-700">No IoT bins registered yet</p>
          <p className="mt-1 text-xs text-slate-500">
            See <code>iot/WIRING.md</code> and <code>iot/simulator/simulate.mjs</code> to test without hardware.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map((d) => {
            const weight = d.last_weight_kg !== null ? Number(d.last_weight_kg) : null;
            const maxCap = d.max_capacity_kg ? Number(d.max_capacity_kg) : 25;
            const pct = weight !== null ? Math.max(0, Math.min(100, (weight / maxCap) * 100)) : 0;
            const lastSeenMs = d.last_seen_at ? Date.now() - new Date(d.last_seen_at).getTime() : null;
            const isOnline = lastSeenMs !== null && lastSeenMs < 5 * 60 * 1000;

            return (
              <div
                key={d.id}
                className={`rounded-2xl border bg-white p-4 space-y-3 ${
                  d.is_low_stock ? "border-red-300" : "border-slate-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{d.label}</p>
                    <p className="font-mono text-[11px] text-slate-400">{d.device_code}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isOnline ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {isOnline ? "ONLINE" : "IDLE"}
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <Scale className="h-4 w-4 text-teal-700" />
                  <span className="text-2xl font-extrabold text-slate-900">
                    {weight !== null ? formatQty(weight, "kg") : "—"}
                  </span>
                  {d.is_low_stock && (
                    <span className="ml-auto rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                      LOW STOCK
                    </span>
                  )}
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      d.is_low_stock ? "bg-red-500" : "bg-teal-600"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Alert ≤ {formatQty(Number(d.low_weight_threshold_kg), "kg")}</span>
                  <span>Tare: {formatQty(Number(d.tare_weight_kg), "kg")}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleRegister}
            className="w-full max-w-md rounded-2xl bg-white p-5 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Register Storage Bin</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <Input
              label="Bin Label"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Sona Masoori Rice Bin"
            />
            <Input
              label="Device Code"
              required
              value={deviceCode}
              onChange={(e) => setDeviceCode(e.target.value.toUpperCase())}
              placeholder="BIN-RICE-01"
            />
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Linked Product (optional)
              </label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm min-h-[44px]"
              >
                <option value="">None</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Input
                label="Tare (kg)"
                type="number"
                step="0.01"
                value={tareKg}
                onChange={(e) => setTareKg(e.target.value)}
              />
              <Input
                label="Capacity (kg)"
                type="number"
                step="0.1"
                value={maxKg}
                onChange={(e) => setMaxKg(e.target.value)}
              />
              <Input
                label="Alert ≤ (kg)"
                type="number"
                step="0.1"
                value={lowKg}
                onChange={(e) => setLowKg(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Creating..." : "Create Device & Generate Token"}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}

