"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Lock,
  QrCode,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import type { PlatformPaymentSettings } from "@/lib/platform-settings";

export function PlatformPaymentPanel({
  initialSettings,
}: {
  initialSettings: PlatformPaymentSettings;
}) {
  const [upiId, setUpiId] = useState(initialSettings.upi_id);
  const [payeeName, setPayeeName] = useState(initialSettings.upi_payee_name);
  const [whatsapp, setWhatsapp] = useState(initialSettings.whatsapp_phone);
  const [priceInr, setPriceInr] = useState(String(initialSettings.price_inr || 299));
  const [qrUrl, setQrUrl] = useState<string | null>(initialSettings.qr_image_url);
  const [updatedAt, setUpdatedAt] = useState<string | null>(initialSettings.updated_at);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/platform-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          upi_id: upiId,
          upi_payee_name: payeeName,
          whatsapp_phone: whatsapp,
          price_inr: Number(priceInr),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save settings");
      setUpiId(data.settings.upi_id);
      setPayeeName(data.settings.upi_payee_name);
      setWhatsapp(data.settings.whatsapp_phone);
      setPriceInr(String(data.settings.price_inr));
      setQrUrl(data.settings.qr_image_url);
      setUpdatedAt(data.settings.updated_at);
      setSuccess("Saved! All expired shops will immediately see your updated UPI details.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/platform-settings", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not upload QR");
      setQrUrl(data.settings.qr_image_url);
      setUpdatedAt(data.settings.updated_at);
      setSuccess("Official UPI QR uploaded! Shop owners can now scan it directly.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveQr() {
    if (!qrUrl) return;
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/platform-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          upi_id: upiId,
          upi_payee_name: payeeName,
          whatsapp_phone: whatsapp,
          price_inr: Number(priceInr),
          remove_qr: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not remove QR");
      setQrUrl(null);
      setUpdatedAt(data.settings.updated_at);
      setSuccess("Custom QR removed. Shops will see the fallback generated QR.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove QR");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Left: Official QR Upload */}
      <div className="card-3d-dark rounded-3xl p-5 lg:col-span-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <QrCode className="h-4 w-4 text-teal-400" />
              Official Payment QR Scanner
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Upload the exact QR downloaded from your Google Pay / PhonePe / Paytm app.
              Shop owners scan this exact image to pay you!
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 text-[10px] font-bold text-amber-300 shrink-0">
            <Lock className="h-3 w-3" />
            Admin Only
          </span>
        </div>

        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/80 p-5 flex flex-col items-center justify-center text-center min-h-[260px]">
          {qrUrl ? (
            <>
              <div className="rounded-2xl bg-white p-2.5 shadow-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrUrl}
                  alt="Admin Official UPI QR"
                  className="h-52 w-52 object-contain rounded-lg"
                />
              </div>
              <p className="mt-3 text-[11px] font-bold text-emerald-300">
                Active Official QR — shown to expired shop owners
              </p>
            </>
          ) : (
            <>
              <QrCode className="h-12 w-12 text-slate-600" />
              <p className="mt-3 text-xs font-bold text-slate-300">
                No official QR uploaded yet
              </p>
              <p className="mt-1 text-[11px] text-slate-500 max-w-xs">
                Open Google Pay → Profile → QR Code → Download, then upload it here.
              </p>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="flex-1 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-teal-400 active:scale-[0.98] transition-transform min-h-[44px]">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleQrUpload}
              disabled={uploading}
              className="hidden"
            />
            <Upload className="h-4 w-4" />
            <span>{uploading ? "Uploading..." : qrUrl ? "Replace QR Image" : "Upload QR Image"}</span>
          </label>
          {qrUrl && (
            <button
              type="button"
              onClick={handleRemoveQr}
              disabled={saving || uploading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer min-h-[44px]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          )}
        </div>
        <p className="text-[11px] text-slate-500">
          PNG / JPG / WebP · Max 1 MB · Stored securely, editable only by Platform Admin.
        </p>
      </div>

      {/* Right: Admin UPI Details Form */}
      <form
        onSubmit={handleSave}
        className="card-3d-dark rounded-3xl p-5 lg:col-span-7 space-y-4"
      >
        <div>
          <h3 className="text-sm font-extrabold text-white">
            Admin UPI &amp; Subscription Details
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Only you (Platform Admin) can change these. Updates go live immediately across
            the website and Android/iOS apps — no redeploy needed!
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
            {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-slate-300">
              Admin UPI ID
            </label>
            <input
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="bagojiakash75@oksbi"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400 min-h-[46px]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-300">
              Payee Name (shown to shops)
            </label>
            <input
              value={payeeName}
              onChange={(e) => setPayeeName(e.target.value)}
              required
              placeholder="KiranaMitra"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400 min-h-[46px]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-300">
              Monthly Plan Price (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={priceInr}
              onChange={(e) => setPriceInr(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-teal-400 min-h-[46px]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-slate-300">
              Your WhatsApp Number (for payment screenshots)
            </label>
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="9198XXXXXXXX"
              inputMode="tel"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400 min-h-[46px]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <p className="text-[11px] text-slate-500">
            {updatedAt
              ? `Last updated: ${new Date(updatedAt).toLocaleString("en-IN")}`
              : "Using defaults until saved."}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-teal-400 active:scale-[0.98] transition-transform disabled:opacity-50 min-h-[44px] cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save Payment Settings"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
