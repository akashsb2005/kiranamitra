"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  IndianRupee,
  LogOut,
  Printer,
  Receipt,
  Store,
  User,
} from "lucide-react";
import { formatINR, formatQty } from "@/lib/money";
import { getThemeBackgroundStyle } from "@/lib/themes";
import { Animated3DBackground } from "@/components/ui/Animated3DBackground";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  username: string | null;
  email: string | null;
  address: string | null;
  udhaar_balance: number;
  registered_at?: string | null;
}

interface CustomerOrderItem {
  id: string;
  product_name_snapshot: string;
  unit_snapshot: string;
  qty: number;
  unit_sell_price: number;
  gst_rate?: number;
  gst_amount?: number;
  line_total: number;
}

interface CustomerOrder {
  id: string;
  order_number: string;
  customer_order_seq?: number | null;
  status: string;
  payment_method: string;
  payment_status: string;
  subtotal: number;
  gst_total?: number;
  total_amount: number;
  fulfillment_type: string;
  created_at: string;
  order_items?: CustomerOrderItem[];
}

interface CustomerBill {
  id: string;
  bill_number: string;
  payment_method: string;
  payment_status: string;
  subtotal: number;
  discount_amount: number;
  gst_total?: number;
  total_amount: number;
  paid_amount: number;
  udhaar_amount: number;
  previous_balance?: number;
  new_balance?: number;
  billed_at: string;
  bill_items?: CustomerOrderItem[];
}

interface LedgerRow {
  id: string;
  entry_type: string;
  amount: number;
  balance_after: number;
  payment_mode: string | null;
  note: string | null;
  created_at: string;
}

export function CustomerPortalClient({
  shop,
  initialCustomer,
  initialOrders,
  initialBills,
  initialLedger,
}: {
  shop: {
    id: string;
    name: string;
    name_local: string | null;
    slug: string;
    phone: string;
    address: string | null;
    theme_preset?: string | null;
    theme_bg_url?: string | null;
  };
  initialCustomer: CustomerProfile | null;
  initialOrders: CustomerOrder[];
  initialBills: CustomerBill[];
  initialLedger: LedgerRow[];
}) {
  const [customer, setCustomer] = useState<CustomerProfile | null>(initialCustomer);
  const [orders, setOrders] = useState<CustomerOrder[]>(initialOrders);
  const [bills, setBills] = useState<CustomerBill[]>(initialBills);
  const [ledger, setLedger] = useState<LedgerRow[]>(initialLedger);
  const [tab, setTab] = useState<"bills" | "orders" | "ledger">("bills");

  const [mode, setMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bgStyle = getThemeBackgroundStyle(shop.theme_preset, shop.theme_bg_url);

  async function refreshAccount() {
    const res = await fetch(`/api/public/shops/${shop.slug}/auth/me`);
    if (!res.ok) return;
    const data = await res.json();
    setCustomer(data.customer ?? null);
    setOrders(data.orders ?? []);
    setBills(data.bills ?? []);
    setLedger(data.ledger ?? []);
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const url =
        mode === "register"
          ? `/api/public/shops/${shop.slug}/auth/register`
          : `/api/public/shops/${shop.slug}/auth/login`;
      const payload =
        mode === "register"
          ? { name, phone, email, address, password }
          : { identifier, password };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");
      await refreshAccount();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch(`/api/public/shops/${shop.slug}/auth/logout`, { method: "POST" });
    setCustomer(null);
    setOrders([]);
    setBills([]);
    setLedger([]);
  }

  return (
    <div className="relative min-h-screen pb-16 overflow-x-clip" style={bgStyle}>
      <Animated3DBackground preset={shop.theme_preset} customBgUrl={shop.theme_bg_url} />
      <header className="sticky top-0 z-20 border-b glass-bar px-4 py-3 shadow-xs pt-safe no-print">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <Link href={`/s/${shop.slug}`} className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-slate-900">{shop.name}</p>
              <p className="text-[11px] font-semibold text-teal-700">Customer Portal</p>
            </div>
          </Link>
          {customer && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-red-50 hover:text-red-600 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-2xl p-4 space-y-4">
        {!customer ? (
          <div className="card-3d rounded-3xl p-5 sm:p-6 max-w-md mx-auto">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shrink-0">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900">
                  {mode === "register" ? "Create Customer Account" : "Customer Sign In"}
                </h1>
                <p className="text-xs text-slate-500">
                  Get your unique username, track bills &amp; Udhaar balance at {shop.name}.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`rounded-xl py-2 text-xs font-extrabold cursor-pointer ${
                  mode === "register" ? "bg-white text-teal-800 shadow-sm" : "text-slate-500"
                }`}
              >
                Register (New)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-xl py-2 text-xs font-extrabold cursor-pointer ${
                  mode === "login" ? "bg-white text-teal-800 shadow-sm" : "text-slate-500"
                }`}
              >
                Sign In
              </button>
            </div>

            {error && (
              <div className="mt-3 rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleAuth} className="mt-4 space-y-3.5">
              {mode === "register" ? (
                <>
                  <Input
                    label="Full Name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ramesh Kumar"
                  />
                  <Input
                    label="Mobile Number"
                    required
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9845012345"
                  />
                  <Input
                    label="Email ID (Optional)"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ramesh@example.com"
                  />
                  <Input
                    label="Address (Optional)"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Near Main Road"
                  />
                </>
              ) : (
                <Input
                  label="Username or Mobile Number"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="ramesh_2345 or 9845012345"
                />
              )}

              <Input
                label="PIN / Password (min 4 characters)"
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••"
              />

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy
                  ? "Please wait..."
                  : mode === "register"
                  ? "Register & Open My Portal"
                  : "Sign In to My Portal"}
              </Button>
            </form>
          </div>
        ) : (
          <>
            {/* Customer Profile & Live Balance Hero */}
            <div className="card-hero rounded-3xl p-5 text-white">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 shrink-0">
                    <User className="h-6 w-6 text-teal-200" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold">{customer.name}</h2>
                    {customer.username && (
                      <p className="text-xs font-bold text-amber-300 font-mono">
                        Username: @{customer.username}
                      </p>
                    )}
                    <p className="text-xs text-teal-100/80">
                      {customer.phone}
                      {customer.email ? ` · ${customer.email}` : ""}
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right tabular-nums">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-teal-100/80">
                    Pending Udhaar Balance
                  </p>
                  <p className="text-3xl font-extrabold text-amber-300">
                    {formatINR(Number(customer.udhaar_balance))}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/s/${shop.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-teal-900 shadow-sm"
                >
                  <Store className="h-3.5 w-3.5" />
                  Order Groceries →
                </Link>
              </div>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-3 rounded-2xl bg-white border border-slate-200 p-1 shadow-xs no-print">
              {(
                [
                  ["bills", `My Bills (${bills.length})`, Receipt],
                  ["orders", `Orders (${orders.length})`, ClipboardList],
                  ["ledger", `Ledger (${ledger.length})`, BookOpen],
                ] as const
              ).map(([k, label, Icon]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${
                    tab === k
                      ? "bg-teal-700 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>

            {/* Bills Tab (Customer Safe — NO cost or profit!) */}
            {tab === "bills" && (
              <div className="space-y-3">
                {bills.length === 0 ? (
                  <div className="card-3d rounded-3xl p-8 text-center text-xs text-slate-500">
                    No completed bills yet. Bills appear here automatically when the shop completes your order.
                  </div>
                ) : (
                  bills.map((b, idx) => (
                    <div key={b.id} className="card-3d rounded-3xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <div>
                          <p className="text-sm font-extrabold text-slate-900">
                            Bill #{bills.length - idx}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(b.billed_at).toLocaleString("en-IN")} ·{" "}
                            <span className="uppercase font-bold">
                              {b.payment_method} · {b.payment_status}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 no-print cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" /> Print
                        </button>
                      </div>

                      <div className="space-y-1 text-xs">
                        {(b.bill_items ?? []).map((i) => (
                          <div key={i.id} className="flex justify-between gap-2">
                            <span>
                              {i.product_name_snapshot} ({formatQty(Number(i.qty), i.unit_snapshot)})
                              {Number(i.gst_rate ?? 0) > 0 && (
                                <span className="text-[10px] text-slate-400">
                                  {" "}
                                  · GST {i.gst_rate}%
                                </span>
                              )}
                            </span>
                            <span className="font-bold tabular-nums">
                              {formatINR(Number(i.line_total))}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="rounded-2xl bg-slate-50 p-3 space-y-1 text-xs tabular-nums">
                        {Number(b.gst_total ?? 0) > 0 && (
                          <div className="flex justify-between text-slate-500">
                            <span>Includes GST</span>
                            <span>{formatINR(Number(b.gst_total ?? 0))}</span>
                          </div>
                        )}
                        <div className="flex justify-between font-extrabold text-slate-900 text-sm">
                          <span>This Bill Total</span>
                          <span>{formatINR(Number(b.total_amount))}</span>
                        </div>
                        {(Number(b.previous_balance ?? 0) > 0 || b.payment_method === "udhaar") && (
                          <>
                            <div className="flex justify-between text-amber-800 border-t border-slate-200 pt-1">
                              <span>Previous Pending Balance</span>
                              <span className="font-bold">
                                {formatINR(Number(b.previous_balance ?? 0))}
                              </span>
                            </div>
                            <div className="flex justify-between text-rose-700 font-extrabold">
                              <span>Updated Total Balance</span>
                              <span>{formatINR(Number(b.new_balance ?? b.previous_balance ?? 0))}</span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Orders Tab */}
            {tab === "orders" && (
              <div className="space-y-3">
                {orders.length === 0 ? (
                  <div className="card-3d rounded-3xl p-8 text-center text-xs text-slate-500">
                    You have not placed any orders yet.
                  </div>
                ) : (
                  orders.map((o, idx) => (
                    <Link
                      key={o.id}
                      href={`/s/${shop.slug}/order/${o.id}`}
                      className="card-3d block rounded-3xl p-4 space-y-2 hover:border-teal-300"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-slate-900">
                            Order #{o.customer_order_seq ?? orders.length - idx}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(o.created_at).toLocaleString("en-IN")} ·{" "}
                            <span className="uppercase font-bold">
                              {o.status} · {o.payment_method}
                            </span>
                          </p>
                        </div>
                        <span className="text-base font-extrabold text-teal-800 tabular-nums">
                          {formatINR(Number(o.total_amount))}
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-teal-700">
                        Tap to track live order status →
                      </p>
                    </Link>
                  ))
                )}
              </div>
            )}

            {/* Ledger Tab */}
            {tab === "ledger" && (
              <div className="card-3d rounded-3xl divide-y divide-slate-100 overflow-hidden">
                {ledger.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">
                    No ledger entries yet.
                  </p>
                ) : (
                  ledger.map((l) => {
                    const isCredit =
                      l.entry_type === "credit_payment" ||
                      l.entry_type === "adjustment_credit";
                    return (
                      <div
                        key={l.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-xs tabular-nums"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-xl shrink-0 ${
                              isCredit
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            <IndianRupee className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">
                              {l.note || l.entry_type.replace(/_/g, " ")}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {new Date(l.created_at).toLocaleString("en-IN")}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className={`font-extrabold ${
                              isCredit ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            {isCredit ? "-" : "+"}
                            {formatINR(Number(l.amount))}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            Bal: {formatINR(Number(l.balance_after))}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
