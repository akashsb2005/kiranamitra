"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  IndianRupee,
  MessageCircle,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/provider";
import { formatINR } from "@/lib/money";
import { generateIdempotencyKey } from "@/lib/utils";
import { customerSchema, udhaarPaymentSchema } from "@/lib/validation/phase2-to-5";
import { buildUdhaarReminderMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { Bill, Customer, Order, Shop, UdhaarLedgerEntry } from "@/types/database";

interface UdhaarClientProps {
  shop: Shop;
  isWritable: boolean;
  initialCustomers: Customer[];
}

export function UdhaarClient({ shop, isWritable, initialCustomers }: UdhaarClientProps) {
  const { locale, t } = useI18n();
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers);
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selected, setSelected] = useState<Customer | null>(null);
  const [drawerTab, setDrawerTab] = useState<"ledger" | "bills" | "orders">("ledger");
  const [ledger, setLedger] = useState<UdhaarLedgerEntry[]>([]);
  const [custBills, setCustBills] = useState<Bill[]>([]);
  const [custOrders, setCustOrders] = useState<Order[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState<"cash" | "upi">("cash");
  const [payNote, setPayNote] = useState("");
  const [paying, setPaying] = useState(false);

  // Manual balance adjustment (Add opening due / waive credit)
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjType, setAdjType] = useState<"adjustment_debit" | "adjustment_credit">("adjustment_debit");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjNote, setAdjNote] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  const totalDue = useMemo(
    () =>
      customers.reduce(
        (sum, c) => sum + Math.max(0, Number(c.udhaar_balance)),
        0
      ),
    [customers]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q)
      )
      .sort((a, b) => Number(b.udhaar_balance) - Number(a.udhaar_balance));
  }, [customers, query]);

  async function loadCustomer360(c: Customer) {
    setLoadingLedger(true);
    try {
      const supabase = createClient();
      const [{ data: lData }, { data: bData }, { data: oData }] = await Promise.all([
        supabase
          .from("udhaar_ledger")
          .select("*")
          .eq("shop_id", shop.id)
          .eq("customer_id", c.id)
          .order("created_at", { ascending: false })
          .limit(60),
        supabase
          .from("bills")
          .select("*")
          .eq("shop_id", shop.id)
          .eq("customer_id", c.id)
          .order("billed_at", { ascending: false })
          .limit(50),
        supabase
          .from("orders")
          .select("*")
          .eq("shop_id", shop.id)
          .or(`customer_id.eq.${c.id},customer_phone.eq.${c.phone}`)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
      setLedger((lData ?? []) as UdhaarLedgerEntry[]);
      setCustBills((bData ?? []) as Bill[]);
      setCustOrders((oData ?? []) as Order[]);
    } finally {
      setLoadingLedger(false);
    }
  }

  async function openLedger(c: Customer) {
    setSelected(c);
    setDrawerTab("ledger");
    setError(null);
    setNotice(null);
    setPayAmount("");
    setPayNote("");
    setAdjOpen(false);
    await loadCustomer360(c);
  }

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = customerSchema.safeParse({ name, phone, address });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Invalid customer");
      return;
    }
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("customers")
      .insert({
        shop_id: shop.id,
        name: parsed.data.name,
        phone: parsed.data.phone,
        address: parsed.data.address || null,
      })
      .select("*")
      .single();
    if (err) {
      setError(
        err.message.includes("duplicate")
          ? "A customer with this phone number already exists."
          : err.message
      );
      return;
    }
    setCustomers((prev) => [...prev, data as Customer]);
    setAddOpen(false);
    setName("");
    setPhone("");
    setAddress("");
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setNotice(null);
    const parsed = udhaarPaymentSchema.safeParse({
      customer_id: selected.id,
      amount: payAmount,
      payment_mode: payMode,
      note: payNote,
      client_entry_id: generateIdempotencyKey(),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Invalid payment");
      return;
    }

    setPaying(true);
    try {
      const supabase = createClient();
      const { data, error: rpcErr } = await supabase.rpc("record_udhaar_payment", {
        p_shop_id: shop.id,
        p_customer_id: parsed.data.customer_id,
        p_amount: parsed.data.amount,
        p_payment_mode: parsed.data.payment_mode,
        p_note: parsed.data.note || null,
        p_client_entry_id: parsed.data.client_entry_id,
      });
      if (rpcErr) throw rpcErr;

      const res = data as {
        entry_id: string;
        balance_after: number;
        bills_settled?: number;
      };
      const updatedBal = Number(res.balance_after);
      setCustomers((prev) =>
        prev.map((c) => (c.id === selected.id ? { ...c, udhaar_balance: updatedBal } : c))
      );
      setSelected((prev) => (prev ? { ...prev, udhaar_balance: updatedBal } : null));
      setPayAmount("");
      setPayNote("");
      setNotice(
        res.bills_settled && res.bills_settled > 0
          ? `Payment saved! Auto-settled ${res.bills_settled} open bill(s) & updated balance.`
          : "Payment recorded & balance updated!"
      );
      await loadCustomer360({ ...selected, udhaar_balance: updatedBal });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record payment");
    } finally {
      setPaying(false);
    }
  }

  async function handleAdjustBalance(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const amt = Number(adjAmount);
    if (!amt || amt <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    setError(null);
    setNotice(null);
    setAdjusting(true);
    try {
      const supabase = createClient();
      const { data, error: rpcErr } = await supabase.rpc("record_udhaar_adjustment", {
        p_shop_id: shop.id,
        p_customer_id: selected.id,
        p_entry_type: adjType,
        p_amount: amt,
        p_note: adjNote.trim() || "Manual balance adjustment",
      });
      if (rpcErr) throw rpcErr;
      const updatedBal = Number((data as { balance_after: number }).balance_after);
      setCustomers((prev) =>
        prev.map((c) => (c.id === selected.id ? { ...c, udhaar_balance: updatedBal } : c))
      );
      setSelected((prev) => (prev ? { ...prev, udhaar_balance: updatedBal } : null));
      setAdjAmount("");
      setAdjNote("");
      setAdjOpen(false);
      setNotice("Customer balance adjusted!");
      await loadCustomer360({ ...selected, udhaar_balance: updatedBal });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Adjustment failed");
    } finally {
      setAdjusting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">{t("udhaar.title")}</h2>
          <p className="text-xs text-slate-500">
            Total due: <strong className="text-red-600">{formatINR(totalDue)}</strong> · Tap any
            customer for purchases, bills, orders &amp; balance updates
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)} disabled={!isWritable}>
          <Plus className="h-4 w-4" />
          <span>{t("udhaar.addCustomer")}</span>
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer name or phone..."
          className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm min-h-[44px]"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-2 text-sm font-bold text-slate-700">No customers yet</p>
        </div>
      ) : (
        <div className="card-3d divide-y divide-slate-100 rounded-2xl overflow-hidden">
          {filtered.map((c) => {
            const bal = Number(c.udhaar_balance);
            const waUrl =
              bal > 0
                ? buildWhatsAppUrl(
                    c.phone,
                    buildUdhaarReminderMessage({
                      locale,
                      customerName: c.name,
                      shopName: shop.name,
                      balance: bal,
                      upiId: shop.upi_id,
                    })
                  )
                : null;
            return (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50"
              >
                <button
                  type="button"
                  onClick={() => openLedger(c)}
                  className="flex-1 text-left min-w-0"
                >
                  <p className="truncate text-sm font-bold text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-500">
                    {c.phone} · Tap for purchases &amp; payment history
                  </p>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm font-extrabold ${
                      bal > 0 ? "text-red-600" : "text-emerald-700"
                    }`}
                  >
                    {formatINR(bal)}
                  </span>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="WhatsApp reminder"
                      className="rounded-lg bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Customer Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAddCustomer}
            className="w-full max-w-sm rounded-2xl bg-white p-5 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{t("udhaar.addCustomer")}</h3>
              <button type="button" onClick={() => setAddOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <Input
              label="Customer name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Mobile number"
              required
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Address (optional)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <Button type="submit" className="w-full">
              {t("common.save")}
            </Button>
          </form>
        </div>
      )}

      {/* Customer 360° Drawer: Ledger + Bills/Purchases + QR Orders */}
      {selected && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 z-10">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{selected.name}</h3>
                <p className="text-xs text-slate-500">
                  {selected.phone} · Balance:{" "}
                  <strong
                    className={
                      Number(selected.udhaar_balance) > 0 ? "text-red-600" : "text-emerald-700"
                    }
                  >
                    {formatINR(Number(selected.udhaar_balance))}
                  </strong>
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-200">
              {(
                [
                  ["ledger", `Balance & Ledger (${ledger.length})`],
                  ["bills", `Bills (${custBills.length})`],
                  ["orders", `QR Orders (${custOrders.length})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDrawerTab(k)}
                  className={`flex-1 py-2.5 px-2 text-xs font-bold border-b-2 transition ${
                    drawerTab === k
                      ? "border-teal-700 text-teal-800 bg-teal-50/40"
                      : "border-transparent text-slate-500"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {error && (
              <p className="mx-4 mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}
            {notice && (
              <p className="mx-4 mt-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
                {notice}
              </p>
            )}

            {drawerTab === "ledger" && (
              <>
                <form
                  onSubmit={handleRecordPayment}
                  className="p-4 border-b border-slate-100 space-y-3"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      label="Payment received (₹)"
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                    />
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Mode
                      </label>
                      <select
                        value={payMode}
                        onChange={(e) => setPayMode(e.target.value as "cash" | "upi")}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm min-h-[44px]"
                      >
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                      </select>
                    </div>
                  </div>
                  <Input
                    label="Note (optional)"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="Part payment / settled old bill"
                  />
                  <div className="flex gap-2">
                    <Button type="submit" className="flex-1" disabled={paying || !isWritable}>
                      <IndianRupee className="h-4 w-4" />
                      <span>{paying ? "Saving..." : t("udhaar.recordPayment")}</span>
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setAdjOpen((v) => !v)}
                      disabled={!isWritable}
                    >
                      <SlidersHorizontal className="h-4 w-4" /> Adjust
                    </Button>
                  </div>
                </form>

                {adjOpen && (
                  <form
                    onSubmit={handleAdjustBalance}
                    className="p-4 bg-slate-50 border-b border-slate-200 space-y-2.5"
                  >
                    <p className="text-xs font-bold text-slate-800">
                      Update / Adjust Customer Balance Manually
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={adjType}
                        onChange={(e) =>
                          setAdjType(
                            e.target.value as "adjustment_debit" | "adjustment_credit"
                          )
                        }
                        className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs min-h-[40px]"
                      >
                        <option value="adjustment_debit">+ Add Due / Opening Balance</option>
                        <option value="adjustment_credit">− Reduce Due / Discount</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="Amount ₹"
                        value={adjAmount}
                        onChange={(e) => setAdjAmount(e.target.value)}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs min-h-[40px]"
                      />
                    </div>
                    <input
                      placeholder="Reason (e.g. Old notebook balance)"
                      value={adjNote}
                      onChange={(e) => setAdjNote(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs min-h-[38px]"
                    />
                    <Button type="submit" size="sm" disabled={adjusting}>
                      {adjusting ? "Updating..." : "Apply Balance Adjustment"}
                    </Button>
                  </form>
                )}

                <div className="p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Ledger History
                  </h4>
                  {loadingLedger ? (
                    <p className="text-xs text-slate-400">Loading...</p>
                  ) : ledger.length === 0 ? (
                    <p className="text-xs text-slate-400">No entries yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {ledger.map((e) => {
                        const isCredit =
                          e.entry_type === "credit_payment" ||
                          e.entry_type === "adjustment_credit";
                        return (
                          <div
                            key={e.id}
                            className="flex items-center justify-between py-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-slate-800">
                                {isCredit ? "Payment / Credit" : "Udhaar / Debit"}
                                {e.payment_mode ? ` (${e.payment_mode.toUpperCase()})` : ""}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {new Date(e.created_at).toLocaleString("en-IN")}
                                {e.note ? ` · ${e.note}` : ""}
                              </p>
                            </div>
                            <div className="text-right">
                              <p
                                className={`font-bold ${
                                  isCredit ? "text-emerald-700" : "text-red-600"
                                }`}
                              >
                                {isCredit ? "-" : "+"}
                                {formatINR(Number(e.amount))}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                Bal: {formatINR(Number(e.balance_after))}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            {drawerTab === "bills" && (
              <div className="p-4 divide-y divide-slate-100">
                {loadingLedger ? (
                  <p className="text-xs text-slate-400">Loading...</p>
                ) : custBills.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No counter bills / walk-in purchases linked yet.
                  </p>
                ) : (
                  custBills.map((b) => (
                    <div key={b.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">
                          {b.bill_number}{" "}
                          <span
                            className={`ml-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                              b.payment_status === "paid"
                                ? "bg-emerald-100 text-emerald-800"
                                : b.payment_status === "partial"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {b.payment_status}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(b.billed_at).toLocaleString("en-IN")} · Paid{" "}
                          {formatINR(Number(b.paid_amount))}
                          {Number(b.udhaar_amount) > 0 &&
                            ` · Due ${formatINR(Number(b.udhaar_amount))}`}
                        </p>
                      </div>
                      <span className="font-extrabold text-slate-900">
                        {formatINR(Number(b.total_amount))}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {drawerTab === "orders" && (
              <div className="p-4 divide-y divide-slate-100">
                {loadingLedger ? (
                  <p className="text-xs text-slate-400">Loading...</p>
                ) : custOrders.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No QR orders from this customer yet.
                  </p>
                ) : (
                  custOrders.map((o) => (
                    <div key={o.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">
                          {o.order_number}{" "}
                          <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold uppercase text-slate-700">
                            {o.status}
                          </span>
                          <span
                            className={`ml-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                              o.payment_status === "paid"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {o.payment_method} · {o.payment_status}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(o.created_at).toLocaleString("en-IN")}
                        </p>
                      </div>
                      <span className="font-extrabold text-slate-900">
                        {formatINR(Number(o.total_amount))}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
