"use client";

import React, { useState } from "react";
import { Lock, MessageCircle, Printer, Receipt, TrendingUp, X } from "lucide-react";
import { formatINR, formatQty } from "@/lib/money";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/Button";

export interface DualBillItem {
  name: string;
  qty: number;
  unit: string;
  unitSellPrice: number;
  unitBuyPrice: number;
  gstRate: number;
  gstAmount: number;
  lineTotal: number;
  lineCost: number;
  profitAmount: number;
}

export interface DualBillData {
  shopName: string;
  shopAddress: string | null;
  shopPhone: string;
  gstin: string | null;
  footer: string | null;
  billNumber: string;
  orderNumber: string;
  billedAt: string;
  paymentMethod: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  customerUsername?: string | null;
  subtotal: number;
  discountAmount: number;
  gstTotal: number;
  totalAmount: number;
  costTotal: number;
  profitTotal: number;
  paidAmount: number;
  udhaarAmount: number;
  previousBalance: number;
  newBalance: number;
  items: DualBillItem[];
}

export function DualBillModal({
  bill,
  isOwner,
  onClose,
}: {
  bill: DualBillData;
  isOwner: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"customer" | "profit">("customer");

  const grandPayable =
    bill.paymentMethod === "udhaar"
      ? bill.newBalance
      : bill.previousBalance + (bill.paymentStatus === "paid" ? 0 : bill.totalAmount);

  const marginPct =
    bill.totalAmount > 0
      ? Math.round((bill.profitTotal / bill.totalAmount) * 1000) / 10
      : 0;

  // Strictly customer-safe WhatsApp bill message — ZERO cost or profit ever included!
  const itemLines = bill.items
    .map(
      (i) =>
        `• ${i.name} (${formatQty(i.qty, i.unit)}) = ${formatINR(i.lineTotal)}${
          i.gstRate > 0 ? ` [GST ${i.gstRate}%]` : ""
        }`
    )
    .join("\n");

  const customerMessage = [
    `*${bill.shopName}*`,
    `Bill: ${bill.billNumber} (${bill.orderNumber})`,
    `Customer: ${bill.customerName}${
      bill.customerUsername ? ` (@${bill.customerUsername})` : ""
    }`,
    `Date: ${new Date(bill.billedAt).toLocaleString("en-IN")}`,
    `---`,
    itemLines,
    `---`,
    bill.gstTotal > 0 ? `Includes GST: ${formatINR(bill.gstTotal)}` : null,
    `This Bill Total: *${formatINR(bill.totalAmount)}*`,
    `Payment: ${bill.paymentMethod.toUpperCase()} (${bill.paymentStatus.toUpperCase()})`,
    bill.previousBalance > 0
      ? `Previous Pending Balance: ${formatINR(bill.previousBalance)}`
      : null,
    bill.paymentMethod === "udhaar"
      ? `Updated Ledger Balance: *${formatINR(bill.newBalance)}*`
      : bill.previousBalance > 0
      ? `Total Payable (incl. past balance): *${formatINR(grandPayable)}*`
      : null,
    bill.footer || "Thank you for shopping with us!",
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 p-0 sm:p-4">
      <div className="flex w-full max-w-2xl flex-col h-[95dvh] sm:h-auto sm:max-h-[90dvh] rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden">
        {/* Sticky Header */}
        <div className="shrink-0 border-b border-slate-200 px-4 py-3.5 sm:px-5 no-print">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Dual Bills · {bill.billNumber}
              </h3>
              <p className="text-[11px] font-medium text-slate-500">
                {bill.orderNumber} · {bill.customerName}
                {bill.customerUsername ? ` (@${bill.customerUsername})` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab("customer")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                tab === "customer"
                  ? "bg-white text-teal-800 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Customer Bill (Share)
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setTab("profit")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                  tab === "profit"
                    ? "bg-slate-900 text-emerald-300 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                Owner Profit Bill
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Bill Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {tab === "customer" ? (
            <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-5 space-y-4 font-mono text-xs">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <p className="text-base font-extrabold text-slate-900">{bill.shopName}</p>
                {bill.shopAddress && <p className="text-[11px] text-slate-500">{bill.shopAddress}</p>}
                <p className="text-[11px] text-slate-500">Ph: {bill.shopPhone}</p>
                {bill.gstin && <p className="text-[11px] text-slate-500">GSTIN: {bill.gstin}</p>}
              </div>

              <div className="space-y-1 text-[11px] text-slate-700 border-b border-dashed border-slate-300 pb-3">
                <div className="flex justify-between">
                  <span>Bill: <strong>{bill.billNumber}</strong></span>
                  <span>{bill.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>Customer: <strong>{bill.customerName}</strong></span>
                  <span>{bill.customerPhone}</span>
                </div>
                {bill.customerUsername && (
                  <p className="text-teal-700 font-bold">Portal ID: @{bill.customerUsername}</p>
                )}
                <p className="text-slate-400">
                  {new Date(bill.billedAt).toLocaleString("en-IN")}
                </p>
              </div>

              <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
                <div className="flex justify-between font-bold text-[10px] text-slate-500 uppercase">
                  <span>Item</span>
                  <span>Amount</span>
                </div>
                {bill.items.map((i, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{i.name}</p>
                      <p className="text-[10px] text-slate-500">
                        {formatQty(i.qty, i.unit)} × {formatINR(i.unitSellPrice)}
                        {i.gstRate > 0 ? ` · GST ${i.gstRate}%` : ""}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900 shrink-0 tabular-nums">
                      {formatINR(i.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 tabular-nums">
                {bill.gstTotal > 0 && (
                  <>
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>CGST</span>
                      <span>{formatINR(bill.gstTotal / 2)}</span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>SGST</span>
                      <span>{formatINR(bill.gstTotal / 2)}</span>
                    </div>
                  </>
                )}
                {bill.discountAmount > 0 && (
                  <div className="flex justify-between text-[11px] text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatINR(bill.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1">
                  <span>This Bill Total</span>
                  <span>{formatINR(bill.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>Payment Mode</span>
                  <span className="uppercase font-bold">
                    {bill.paymentMethod} · {bill.paymentStatus}
                  </span>
                </div>
              </div>

              {(bill.previousBalance > 0 || bill.paymentMethod === "udhaar") && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1 tabular-nums">
                  <div className="flex justify-between text-[11px] text-amber-900">
                    <span>Previous Pending Balance</span>
                    <span className="font-bold">{formatINR(bill.previousBalance)}</span>
                  </div>
                  {bill.paymentMethod === "udhaar" && (
                    <div className="flex justify-between text-[11px] text-amber-900">
                      <span>Added to Udhaar Ledger</span>
                      <span className="font-bold">+{formatINR(bill.udhaarAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-extrabold text-rose-700 border-t border-amber-200 pt-1">
                    <span>Total Balance Payable</span>
                    <span>{formatINR(grandPayable)}</span>
                  </div>
                </div>
              )}

              <p className="text-center text-[11px] text-slate-500 pt-2">
                {bill.footer || "Thank you for shopping with us!"}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-950 text-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                    <Lock className="h-3 w-3" /> Private — Do Not Share With Customer
                  </span>
                  <h4 className="mt-1.5 text-base font-extrabold flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-emerald-400" />
                    Owner Profit &amp; Cost Statement
                  </h4>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-[11px] text-slate-400">Net Profit ({marginPct}%)</p>
                  <p className="text-2xl font-extrabold text-emerald-400">
                    {formatINR(bill.profitTotal)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Sale Total</p>
                  <p className="mt-1 text-base font-extrabold text-slate-900">
                    {formatINR(bill.totalAmount)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Total Cost</p>
                  <p className="mt-1 text-base font-extrabold text-slate-800">
                    {formatINR(bill.costTotal)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Total GST</p>
                  <p className="mt-1 text-base font-extrabold text-indigo-700">
                    {formatINR(bill.gstTotal)}
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-[10px] font-bold text-emerald-700 uppercase">Net Profit</p>
                  <p className="mt-1 text-base font-extrabold text-emerald-800">
                    {formatINR(bill.profitTotal)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="bg-slate-100 text-[10px] uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Item</th>
                      <th className="px-3 py-2.5 font-bold text-right">Qty</th>
                      <th className="px-3 py-2.5 font-bold text-right">Cost</th>
                      <th className="px-3 py-2.5 font-bold text-right">Sell</th>
                      <th className="px-3 py-2.5 font-bold text-right">GST</th>
                      <th className="px-3 py-2.5 font-bold text-right text-emerald-700">
                        Profit
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bill.items.map((i, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2.5 font-bold text-slate-900">{i.name}</td>
                        <td className="px-3 py-2.5 text-right text-slate-600">
                          {formatQty(i.qty, i.unit)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-600">
                          {formatINR(i.lineCost)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                          {formatINR(i.lineTotal)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-indigo-700">
                          {formatINR(i.gstAmount)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-extrabold ${
                            i.profitAmount >= 0 ? "text-emerald-700" : "text-rose-600"
                          }`}
                        >
                          {formatINR(i.profitAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs flex flex-wrap justify-between gap-2 tabular-nums">
                <span className="font-semibold text-amber-900">
                  Customer Ledger: {formatINR(bill.previousBalance)} →{" "}
                  <strong>{formatINR(bill.newBalance)}</strong>
                </span>
                <span className="font-bold text-slate-700 uppercase">
                  {bill.paymentMethod} · {bill.paymentStatus}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-4 py-3 pb-safe flex flex-wrap gap-2 no-print">
          <Button variant="outline" className="flex-1" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print {tab === "customer" ? "Customer Bill" : "Profit Sheet"}
          </Button>
          {tab === "customer" && (
            <a
              href={buildWhatsAppUrl(bill.customerPhone, customerMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm min-h-[44px]"
            >
              <MessageCircle className="h-4 w-4" />
              Send Bill on WhatsApp
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
