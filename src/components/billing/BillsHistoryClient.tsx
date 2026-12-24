"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, RotateCcw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/money";
import { Button } from "@/components/ui/Button";
import { ReceiptPrint, type PrintableReceiptData } from "@/components/billing/ReceiptPrint";
import type { Bill, Shop } from "@/types/database";

export function BillsHistoryClient({
  shop,
  isOwner,
  isWritable,
  initialBills,
}: {
  shop: Shop;
  isOwner: boolean;
  isWritable: boolean;
  initialBills: Bill[];
}) {
  const [bills, setBills] = useState<Bill[]>(initialBills);
  const [receipt, setReceipt] = useState<PrintableReceiptData | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  function openReprint(bill: Bill) {
    setReceipt({
      shopName: shop.name,
      shopAddress: shop.address,
      shopPhone: shop.phone,
      gstin: shop.gstin,
      footer: shop.receipt_footer,
      billNumber: bill.bill_number,
      billedAt: bill.billed_at,
      paymentMethod: bill.payment_method,
      subtotal: Number(bill.subtotal),
      discountAmount: Number(bill.discount_amount),
      totalAmount: Number(bill.total_amount),
      paidAmount: Number(bill.paid_amount),
      udhaarAmount: Number(bill.udhaar_amount),
      items: (bill.bill_items ?? []).map((item) => ({
        name: item.product_name_snapshot,
        qty: Number(item.qty),
        unit: item.unit_snapshot,
        unitPrice: Number(item.unit_sell_price),
        lineTotal: Number(item.line_total),
      })),
    });
  }

  async function handleVoid(bill: Bill) {
    if (!isOwner || !isWritable) return;
    if (
      !window.confirm(
        `Void ${bill.bill_number}? This restores stock and reverses any udhaar added.`
      )
    ) {
      return;
    }
    setBusyId(bill.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("void_counter_bill", {
        p_shop_id: shop.id,
        p_bill_id: bill.id,
        p_reason: "Voided by owner",
      });
      if (error) throw error;
      setBills((prev) =>
        prev.map((b) => (b.id === bill.id ? { ...b, status: "voided" } : b))
      );
      showToast(`Voided ${bill.bill_number}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not void bill");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-4 right-4 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg no-print">
          {toast}
        </div>
      )}

      <div className="flex items-center gap-3 no-print">
        <Link
          href="/billing"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Billing
        </Link>
        <h2 className="text-xl font-extrabold text-slate-900">Bill History</h2>
      </div>

      {bills.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No bills recorded yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden no-print">
          {bills.map((b) => (
            <div
              key={b.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-extrabold text-slate-900">
                    {b.bill_number}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                    {b.payment_method}
                  </span>
                  {b.offline_created && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      Offline synced
                    </span>
                  )}
                  {b.status === "voided" && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 uppercase">
                      Voided
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {new Date(b.billed_at).toLocaleString("en-IN")} ·{" "}
                  {(b.bill_items ?? []).length} item(s)
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-sm font-extrabold ${
                    b.status === "voided" ? "line-through text-slate-400" : "text-teal-800"
                  }`}
                >
                  {formatINR(Number(b.total_amount))}
                </span>
                <Button size="sm" variant="outline" onClick={() => openReprint(b)}>
                  <Printer className="h-3.5 w-3.5" /> Reprint
                </Button>
                {isOwner && b.status === "completed" && (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={!isWritable || busyId === b.id}
                    onClick={() => handleVoid(b)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Void
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {receipt && <ReceiptPrint receipt={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

