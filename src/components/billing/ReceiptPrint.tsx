"use client";

import React from "react";
import { MessageCircle, Printer, X } from "lucide-react";
import { formatINR, formatQty } from "@/lib/money";
import { buildBillReceiptMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/Button";

export interface PrintableReceiptData {
  shopName: string;
  shopAddress?: string | null;
  shopPhone: string;
  gstin?: string | null;
  footer?: string | null;
  billNumber: string;
  billedAt: string;
  paymentMethod: string;
  subtotal: number;
  discountAmount: number;
  gstTotal?: number;
  gstInclusive?: boolean;
  totalAmount: number;
  paidAmount: number;
  udhaarAmount: number;
  customerPhone?: string | null;
  customerName?: string | null;
  offlinePending?: boolean;
  items: Array<{
    name: string;
    qty: number;
    unit: string;
    unitPrice: number;
    gstRate?: number;
    gstAmount?: number;
    lineTotal: number;
  }>;
}

export function ReceiptPrint({
  receipt,
  onClose,
}: {
  receipt: PrintableReceiptData;
  onClose: () => void;
}) {
  const waUrl = receipt.customerPhone
    ? buildWhatsAppUrl(
        receipt.customerPhone,
        buildBillReceiptMessage({
          shopName: receipt.shopName,
          billNumber: receipt.billNumber,
          totalAmount: receipt.totalAmount,
          paidAmount: receipt.paidAmount,
          udhaarAmount: receipt.udhaarAmount,
          items: receipt.items.map((i) => ({
            name: i.name,
            qty: i.qty,
            unit: i.unit,
            lineTotal: i.lineTotal,
          })),
        })
      )
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 no-print">
          <h3 className="text-sm font-bold text-slate-900">
            Receipt · {receipt.billNumber}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Thermal receipt area (58mm/80mm friendly) */}
        <div
          id="thermal-receipt"
          className="mx-auto max-w-[300px] p-4 font-mono text-[12px] text-slate-900"
        >
          <div className="text-center border-b border-dashed border-slate-400 pb-2">
            <p className="text-sm font-bold">{receipt.shopName}</p>
            {receipt.shopAddress && <p className="text-[11px]">{receipt.shopAddress}</p>}
            <p className="text-[11px]">Ph: {receipt.shopPhone}</p>
            {receipt.gstin && <p className="text-[10px]">GSTIN: {receipt.gstin}</p>}
          </div>

          <div className="py-2 border-b border-dashed border-slate-400 text-[11px] space-y-0.5">
            <div className="flex justify-between">
              <span>Bill: {receipt.billNumber}</span>
              <span className="uppercase">{receipt.paymentMethod}</span>
            </div>
            <div>{new Date(receipt.billedAt).toLocaleString("en-IN")}</div>
            {receipt.customerName && <div>Customer: {receipt.customerName}</div>}
            {receipt.offlinePending && (
              <div className="font-bold text-amber-700">QUEUED OFFLINE — PENDING SYNC</div>
            )}
          </div>

          <div className="py-2 border-b border-dashed border-slate-400 space-y-1">
            {receipt.items.map((item, idx) => (
              <div key={idx} className="flex justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{item.name}</div>
                  <div className="text-[10px] text-slate-600">
                    {formatQty(item.qty, item.unit)} × {formatINR(item.unitPrice)}
                    {item.gstRate && item.gstRate > 0 ? ` · GST ${item.gstRate}%` : ""}
                  </div>
                </div>
                <span className="shrink-0 font-semibold">{formatINR(item.lineTotal)}</span>
              </div>
            ))}
          </div>

          <div className="py-2 space-y-1">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatINR(receipt.subtotal)}</span>
            </div>
            {receipt.discountAmount > 0 && (
              <div className="flex justify-between">
                <span>Discount</span>
                <span>-{formatINR(receipt.discountAmount)}</span>
              </div>
            )}
            {receipt.gstTotal !== undefined && receipt.gstTotal > 0 && (
              <>
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>CGST ({receipt.gstInclusive ? "incl." : "added"})</span>
                  <span>{formatINR(Math.round((receipt.gstTotal / 2) * 100) / 100)}</span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>SGST ({receipt.gstInclusive ? "incl." : "added"})</span>
                  <span>{formatINR(Math.round((receipt.gstTotal - Math.round((receipt.gstTotal / 2) * 100) / 100) * 100) / 100)}</span>
                </div>
                <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                  <span>Total GST</span>
                  <span>{formatINR(receipt.gstTotal)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between border-t border-slate-300 pt-1 text-sm font-bold">
              <span>TOTAL</span>
              <span>{formatINR(receipt.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span>Paid</span>
              <span>{formatINR(receipt.paidAmount)}</span>
            </div>
            {receipt.udhaarAmount > 0 && (
              <div className="flex justify-between text-[11px] font-bold">
                <span>Udhaar Added</span>
                <span>{formatINR(receipt.udhaarAmount)}</span>
              </div>
            )}
          </div>

          <p className="mt-2 border-t border-dashed border-slate-400 pt-2 text-center text-[10px]">
            {receipt.footer || "Thank you! Visit again."}
          </p>
        </div>

        <div className="flex gap-2 border-t border-slate-200 p-3 no-print">
          <Button
            className="flex-1"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            <span>Print</span>
          </Button>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 min-h-[44px]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

