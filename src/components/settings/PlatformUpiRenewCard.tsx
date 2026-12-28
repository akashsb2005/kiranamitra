"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, MessageCircle, ShieldAlert } from "lucide-react";

interface PlatformUpiRenewCardProps {
  upiId: string;
  payeeName: string;
  amountInr: number;
  whatsappPhone?: string | null;
  shopName: string;
  shopSlug: string;
  ownerPhone: string;
  isExpired: boolean;
}

export function PlatformUpiRenewCard({
  upiId,
  payeeName,
  amountInr,
  whatsappPhone,
  shopName,
  shopSlug,
  ownerPhone,
  isExpired,
}: PlatformUpiRenewCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedAmt, setCopiedAmt] = useState(false);

  const note = `KM-${shopSlug}`;
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${amountInr}&cu=INR&tn=${encodeURIComponent(note)}`;

  useEffect(() => {
    let active = true;
    import("qrcode").then((QRCode) => {
      QRCode.toDataURL(upiUri, { width: 240, margin: 2 }).then((url) => {
        if (active) setQrDataUrl(url);
      });
    });
    return () => {
      active = false;
    };
  }, [upiUri]);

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
    `Hi ${payeeName}, I have paid ₹${amountInr} via UPI for my shop subscription.\nShop: ${shopName} (${shopSlug})\nPhone: ${ownerPhone}\nRef Note: ${note}\nPlease verify and activate +30 days. Thanks!`
  );
  const waHref = waNumber ? `https://wa.me/${waNumber}?text=${waText}` : null;

  return (
    <div
      className={`rounded-3xl border-2 p-4 sm:p-5 space-y-4 ${
        isExpired
          ? "border-rose-300 bg-gradient-to-br from-rose-50 via-white to-amber-50/60"
          : "border-teal-200 bg-gradient-to-br from-teal-50/70 via-white to-emerald-50/50"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {qrDataUrl && (
          <div className="mx-auto sm:mx-0 shrink-0 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`UPI QR to pay ₹${amountInr}`}
              className="h-36 w-36 rounded-lg"
            />
            <p className="mt-1 text-[10px] font-bold text-slate-500">
              Scan from any UPI app
            </p>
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
            <p className="text-xs text-slate-600 mt-0.5">
              Pay to <strong>{payeeName}</strong> using GPay, PhonePe, Paytm, or BHIM.
              Include note <code className="font-mono font-bold text-slate-800">{note}</code>.
            </p>
          </div>

          {/* Primary UPI App Button */}
          <a
            href={upiUri}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-teal-600 to-teal-700 px-5 py-3 text-sm font-extrabold text-white shadow-[0_6px_16px_-6px_rgba(15,118,110,0.7)] active:scale-[0.97] transition-transform min-h-[48px]"
          >
            <ExternalLink className="h-4 w-4" />
            <span>Open UPI App · Pay ₹{amountInr}</span>
          </a>

          {/* Copy UPI ID & Amount */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copyText(upiId, "id")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 active:scale-95 transition-transform cursor-pointer"
            >
              {copiedId ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-teal-700" />
              )}
              <span className="font-mono">{upiId}</span>
            </button>
            <button
              type="button"
              onClick={() => copyText(String(amountInr), "amt")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 active:scale-95 transition-transform cursor-pointer"
            >
              {copiedAmt ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-teal-700" />
              )}
              <span>{copiedAmt ? "Copied!" : `Copy ₹${amountInr}`}</span>
            </button>
          </div>
        </div>
      </div>

      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm active:scale-[0.98] transition-transform min-h-[48px]"
        >
          <MessageCircle className="h-4 w-4" />
          <span>I Paid — Send Screenshot on WhatsApp</span>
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
