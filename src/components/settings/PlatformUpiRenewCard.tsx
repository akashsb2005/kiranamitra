"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Send,
  ShieldAlert,
  Upload,
  XCircle,
} from "lucide-react";
import { buildUpiPayUri } from "@/lib/payments/manual-upi";

interface RenewalProofItem {
  id: string;
  amount_inr: number;
  utr_ref: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  reviewed_at: string | null;
  created_at: string;
}

interface PlatformUpiRenewCardProps {
  shopId: string;
  upiId: string;
  payeeName: string;
  amountInr: number;
  whatsappPhone?: string | null;
  qrImageUrl?: string | null;
  shopName: string;
  shopSlug: string;
  ownerPhone: string;
  isExpired: boolean;
}

export function PlatformUpiRenewCard({
  shopId,
  upiId,
  payeeName,
  amountInr,
  whatsappPhone,
  qrImageUrl,
  shopName,
  shopSlug,
  ownerPhone,
  isExpired,
}: PlatformUpiRenewCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedAmt, setCopiedAmt] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [utrRef, setUtrRef] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofMsg, setProofMsg] = useState<string | null>(null);
  const [proofErr, setProofErr] = useState<string | null>(null);
  const [recentProofs, setRecentProofs] = useState<RenewalProofItem[]>([]);

  useEffect(() => {
    fetch(`/api/subscription/proof?shop_id=${encodeURIComponent(shopId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.proofs)) {
          setRecentProofs(d.proofs);
        }
      })
      .catch(() => {});
  }, [shopId]);

  useEffect(() => {
    if (!proofFile) {
      setProofPreview(null);
      return;
    }
    const url = URL.createObjectURL(proofFile);
    setProofPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [proofFile]);

  async function handleSubmitProof(e: React.FormEvent) {
    e.preventDefault();
    setProofErr(null);
    setProofMsg(null);
    if (!proofFile) {
      setProofErr("Please select your payment screenshot first.");
      return;
    }
    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append("shop_id", shopId);
      fd.append("file", proofFile);
      if (utrRef.trim()) fd.append("utr_ref", utrRef.trim());
      const res = await fetch("/api/subscription/proof", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not upload screenshot");
      setRecentProofs((prev) => [data.proof as RenewalProofItem, ...prev.slice(0, 4)]);
      setProofFile(null);
      setUtrRef("");
      setProofMsg("Screenshot sent directly to Admin! Your plan will be activated (+30 days) once verified.");
    } catch (err) {
      setProofErr(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingProof(false);
    }
  }

  const cleanUpiId = upiId.trim().replace(/\s+/g, "");
  const isValidUpiId = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(cleanUpiId);
  const note = `KM-${shopSlug}`;
  const activeQrSrc = qrImageUrl || qrDataUrl;

  // Personal-UPI-safe URI (NO `am=` or `tn=`, literal `@`, `%20` spaces):
  // GPay / PhonePe block pre-filled `am=` on non-merchant personal UPI IDs with
  // "Something went wrong. Please try again later". This works on BOTH personal & merchant IDs!
  const basicUpiUri = useMemo(
    () =>
      buildUpiPayUri({
        upiId: cleanUpiId,
        payeeName,
      }),
    [cleanUpiId, payeeName]
  );

  // Optional merchant URI (only for verified Business/Merchant UPI IDs)
  const merchantUpiUri = useMemo(
    () =>
      buildUpiPayUri({
        upiId: cleanUpiId,
        payeeName,
        amount: amountInr,
        orderRef: note,
        note: `KiranaMitra ${shopSlug}`,
      }),
    [cleanUpiId, payeeName, amountInr, note, shopSlug]
  );

  useEffect(() => {
    if (qrImageUrl || !isValidUpiId) {
      setQrDataUrl(null);
      return;
    }
    let active = true;
    import("qrcode").then((QRCode) => {
      QRCode.toDataURL(basicUpiUri, {
        width: 320,
        margin: 4, // Proper 4-module white quiet zone for reliable camera/GPay scanning
        errorCorrectionLevel: "M",
        color: {
          dark: "#000000",
          light: "#FFFFFF",
        },
      }).then((url) => {
        if (active) setQrDataUrl(url);
      });
    });
    return () => {
      active = false;
    };
  }, [basicUpiUri, isValidUpiId, qrImageUrl]);

  async function copyText(text: string, type: "id" | "amt") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored
    }
    if (type === "id") {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } else {
      setCopiedAmt(true);
      setTimeout(() => setCopiedAmt(false), 1800);
    }
  }

  const cleanWa = (whatsappPhone ?? "").replace(/\D/g, "");
  const waNumber = cleanWa.length === 10 ? `91${cleanWa}` : cleanWa;
  const waText = encodeURIComponent(
    `Hi ${payeeName}, I have paid ₹${amountInr} via UPI for my shop subscription.\nShop: ${shopName} (${shopSlug})\nPhone: ${ownerPhone}\nRef: ${note}\nPlease verify and activate +30 days. Thanks!`
  );
  const waHref = waNumber ? `https://wa.me/${waNumber}?text=${waText}` : null;

  if (!isValidUpiId && !qrImageUrl) {
    return (
      <div className="rounded-3xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-900 flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          Platform payment QR / UPI ID has not been configured yet. Please contact the
          KiranaMitra support team to renew your plan.
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-3xl border-2 p-4 sm:p-5 space-y-4 ${
        isExpired
          ? "border-rose-300 bg-gradient-to-br from-rose-50 via-white to-amber-50/60"
          : "border-teal-200 bg-gradient-to-br from-teal-50/70 via-white to-emerald-50/50"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        {activeQrSrc && (
          <div className="mx-auto sm:mx-0 shrink-0 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeQrSrc}
              alt={`Official UPI QR for ${payeeName}`}
              className="h-44 w-44 rounded-lg bg-white object-contain"
            />
            <p className="mt-1 text-[11px] font-bold text-slate-700">
              Scan &amp; enter <span className="text-teal-700">₹{amountInr}</span>
            </p>
            <a
              href={activeQrSrc}
              download={`kiranamitra-upi-qr.png`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
            >
              <Download className="h-3 w-3" />
              Save QR for gallery scan
            </a>
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-3">
          <div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide ${
                isExpired
                  ? "bg-rose-100 text-rose-800"
                  : "bg-teal-100 text-teal-800"
              }`}
            >
              {isExpired ? "Trial / Plan Expired · Renew Now" : "Pay via UPI"}
            </span>
            <h4 className="mt-1.5 text-base font-extrabold text-slate-900">
              Pay ₹{amountInr} / month via UPI
            </h4>
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
              ☕ Only ₹6/day — less than a cup of tea!
            </p>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Open your UPI app (GPay, PhonePe, Paytm, BHIM), pay{" "}
              <strong className="text-slate-900">₹{amountInr}</strong> to{" "}
              <strong>{payeeName}</strong>, and add note{" "}
              <code className="font-mono font-bold text-slate-800">{note}</code>.
            </p>
          </div>

          {/* Primary Zero-Decline Actions: Copy UPI ID & Pay Directly in GPay / PhonePe */}
          <div className="rounded-2xl border border-teal-200 bg-white/95 p-3 space-y-2.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-teal-800">
              Fastest Way (100% Works on PhonePe · GPay · Paytm)
            </p>
            <div className="flex flex-wrap gap-2">
              {isValidUpiId && (
                <button
                  type="button"
                  onClick={() => copyText(cleanUpiId, "id")}
                  className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-teal-600 to-teal-700 px-4 py-3 text-sm font-extrabold text-white shadow-[0_6px_16px_-6px_rgba(15,118,110,0.7)] active:scale-[0.97] transition-transform min-h-[48px] cursor-pointer"
                >
                  {copiedId ? (
                    <Check className="h-4 w-4 text-emerald-200" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span className="font-mono">
                    {copiedId ? "UPI ID Copied!" : `Copy ${cleanUpiId}`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => copyText(String(amountInr), "amt")}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-3.5 py-3 text-xs font-extrabold text-slate-800 hover:bg-slate-50 active:scale-95 transition-transform min-h-[48px] cursor-pointer"
              >
                {copiedAmt ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-teal-700" />
                )}
                <span>{copiedAmt ? "Copied!" : `Copy ₹${amountInr}`}</span>
              </button>
            </div>
            <ol className="text-[11px] text-slate-600 list-decimal list-inside space-y-0.5 leading-relaxed">
              <li>
                Tap <strong>Copy {cleanUpiId || "UPI ID"}</strong> (or <strong>Save QR</strong> on the left).
              </li>
              <li>
                Open <strong>PhonePe / GPay / Paytm</strong> directly from your phone.
              </li>
              <li>
                Choose <strong>Pay to UPI ID</strong> (paste) or <strong>Scan from Gallery</strong>, pay <strong>₹{amountInr}</strong>, then upload the screenshot below!
              </li>
            </ol>
          </div>

          {isValidUpiId && (
            <div className="space-y-1.5">
              <p className="text-[11px] text-amber-800 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
                <strong>Why PhonePe shows &ldquo;declined for security reasons&rdquo;:</strong>{" "}
                PhonePe blocks app-to-app links to personal UPI IDs. Using{" "}
                <strong>Copy UPI ID</strong> or <strong>Scan QR from Gallery</strong> above works every time!
              </p>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                <a
                  href={basicUpiUri}
                  className="inline-flex items-center gap-1 font-bold text-slate-600 hover:text-teal-700 underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  Try direct UPI link (Merchant / GPay)
                </a>
                <a
                  href={merchantUpiUri}
                  className="font-semibold text-slate-500 hover:text-teal-700 underline"
                >
                  Pre-filled ₹{amountInr} link
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* In-App Private Screenshot Upload (goes straight to Platform Admin Portal) */}
      <form
        onSubmit={handleSubmitProof}
        className="rounded-2xl border border-teal-200 bg-white p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <p className="text-sm font-extrabold text-slate-900">
              Send Payment Screenshot to Admin
            </p>
            <p className="text-[11px] text-slate-600">
              After paying ₹{amountInr}, upload your GPay / PhonePe / Paytm screenshot here. Only Platform Admin can see it.
            </p>
          </div>
        </div>

        {proofErr && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
            {proofErr}
          </p>
        )}
        {proofMsg && (
          <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{proofMsg}</span>
          </p>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          <input
            value={utrRef}
            onChange={(e) => setUtrRef(e.target.value)}
            placeholder="UTR / Transaction Ref (optional)"
            maxLength={80}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none min-h-[44px]"
          />
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-400 bg-teal-50/70 px-3 py-2.5 text-xs font-extrabold text-teal-900 hover:bg-teal-100/70 min-h-[44px]">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                setProofFile(e.target.files?.[0] ?? null);
                setProofErr(null);
                setProofMsg(null);
              }}
              className="hidden"
            />
            <Upload className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {proofFile ? proofFile.name : "Choose Payment Screenshot"}
            </span>
          </label>
        </div>

        {proofPreview && (
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-200 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={proofPreview}
              alt="Payment screenshot preview"
              className="h-16 w-16 rounded-lg object-cover border border-slate-300 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{proofFile?.name}</p>
              <p className="text-[11px] text-slate-500">
                Ready to send privately to Admin for ₹{amountInr} verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setProofFile(null)}
              className="text-xs font-bold text-rose-600 px-2 py-1 cursor-pointer"
            >
              Remove
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={uploadingProof || !proofFile}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-teal-600 to-teal-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm disabled:opacity-50 active:scale-[0.98] transition-transform min-h-[48px] cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span>{uploadingProof ? "Sending Screenshot..." : "Send Screenshot to Admin"}</span>
        </button>

        {recentProofs.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Your Recent Renewal Proofs
            </p>
            {recentProofs.slice(0, 3).map((p) => (
              <div
                key={p.id}
                className={`flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-[11px] border ${
                  p.status === "approved"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : p.status === "rejected"
                    ? "bg-rose-50 border-rose-200 text-rose-900"
                    : "bg-amber-50 border-amber-200 text-amber-900"
                }`}
              >
                <div className="flex items-start gap-1.5 min-w-0">
                  {p.status === "approved" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
                  ) : p.status === "rejected" ? (
                    <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-600" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                  )}
                  <div className="min-w-0">
                    <p className="font-bold">
                      ₹{p.amount_inr} ·{" "}
                      {p.status === "approved"
                        ? "Approved (+30 days active)"
                        : p.status === "rejected"
                        ? "Rejected"
                        : "Waiting for Admin Verification"}
                    </p>
                    {p.utr_ref && (
                      <p className="font-mono text-[10px] opacity-80">UTR: {p.utr_ref}</p>
                    )}
                    {p.admin_note && (
                      <p className="text-[10px] font-semibold mt-0.5">Note: {p.admin_note}</p>
                    )}
                  </div>
                </div>
                <span className="text-[10px] opacity-75 shrink-0">
                  {new Date(p.created_at).toLocaleDateString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        )}
      </form>

      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm active:scale-[0.98] transition-transform min-h-[44px]"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Also Send on WhatsApp (Optional)</span>
        </a>
      )}

      <p className="flex items-start gap-2 rounded-2xl bg-amber-50/90 border border-amber-200/80 px-3 py-2 text-[11px] font-medium text-amber-900">
        <ShieldAlert className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
        <span>
          Your plan is <strong>not auto-activated</strong> just because a UPI app opened.
          After payment is verified in the bank account, your shop is activated for +30 days.
        </span>
      </p>
    </div>
  );
}
