"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function QrPosterClient({
  shopName,
  shopNameLocal,
  shopSlug,
  upiId,
}: {
  shopName: string;
  shopNameLocal?: string | null;
  shopSlug: string;
  upiId?: string | null;
}) {
  const [url, setUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    const fullUrl = `${window.location.origin}/s/${shopSlug}`;
    setUrl(fullUrl);
    import("qrcode").then((QRCode) => {
      QRCode.toDataURL(fullUrl, { width: 320, margin: 2 }).then(setQrDataUrl);
    });
  }, [shopSlug]);

  return (
    <div className="space-y-4 max-w-md mx-auto">
      <div className="flex items-center justify-between no-print">
        <h2 className="text-lg font-extrabold text-slate-900">Shop QR Poster</h2>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print Poster
        </Button>
      </div>

      <div className="rounded-3xl border-4 border-teal-700 bg-white p-8 text-center space-y-4 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-teal-700">
          Scan to Order Online
        </p>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{shopName}</h1>
          {shopNameLocal && (
            <p className="text-base font-bold text-slate-700 mt-0.5">{shopNameLocal}</p>
          )}
        </div>

        {qrDataUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt="Shop Catalog QR"
            className="mx-auto h-64 w-64 rounded-2xl border border-slate-200 p-2"
          />
        )}

        <p className="text-xs font-medium text-slate-600">
          No app download · No login needed · Pay via UPI or Cash
        </p>
        {upiId && <p className="font-mono text-xs text-slate-500">UPI: {upiId}</p>}
        <p className="font-mono text-[11px] text-teal-700 break-all">{url}</p>
      </div>

      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="no-print flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-teal-800 hover:bg-slate-50"
        >
          <ExternalLink className="h-4 w-4" /> Open Customer Catalog
        </a>
      )}
    </div>
  );
}

