"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  Clock,
  IndianRupee,
  MessageCircle,
  PhoneCall,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Store,
  UserCheck,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/provider";
import { formatINR, formatQty, roundMoney } from "@/lib/money";
import { generateIdempotencyKey } from "@/lib/utils";
import { customerSchema, udhaarPaymentSchema } from "@/lib/validation/phase2-to-5";
import { buildUdhaarReminderMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type {
  Bill,
  BillItem,
  Customer,
  Order,
  OrderItem,
  Shop,
  UdhaarLedgerEntry,
} from "@/types/database";

export interface CustomerQuickStats {
  billsCount: number;
  ordersCount: number;
  totalPurchases: number;
  totalPaid: number;
  lastActivityAt: string | null;
}

type FullBill = Bill & { bill_items?: BillItem[] };
type FullOrder = Order & { order_items?: OrderItem[] };

interface Customer360Snapshot {
  ledger: UdhaarLedgerEntry[];
  bills: FullBill[];
  orders: FullOrder[];
  fetchedAt: number;
}

interface TimelineEvent {
  id: string;
  at: string;
  kind: "payment" | "adjustment_credit" | "adjustment_debit" | "debit_sale" | "bill" | "order";
  title: string;
  subtitle: string;
  amount: number;
  sign: "+" | "-" | "";
  balanceAfter?: number | null;
  badge?: string;
  badgeTone?: "emerald" | "rose" | "amber" | "teal" | "violet" | "slate";
  itemsSummary?: string;
}

interface UdhaarClientProps {
  shop: Shop;
  isWritable: boolean;
  initialCustomers: Customer[];
  initialStats?: Record<string, CustomerQuickStats>;
}

const PORTAL_BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://kiranamitra-omega.vercel.app";

function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return "No activity yet";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sourceLabel(src?: string | null): { text: string; Icon: typeof QrCode } {
  if (src === "phone") return { text: "PHONE", Icon: PhoneCall };
  if (src === "walk_in") return { text: "WALK-IN", Icon: Store };
  return { text: "QR", Icon: QrCode };
}

export function UdhaarClient({
  shop,
  isWritable,
  initialCustomers,
  initialStats = {},
}: UdhaarClientProps) {
  const { locale, t } = useI18n();
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers);
  const [stats, setStats] = useState<Record<string, CustomerQuickStats>>(initialStats);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "due" | "settled" | "portal">("all");
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<"live" | "syncing">("live");

  const [selected, setSelected] = useState<Customer | null>(null);
  const [drawerTab, setDrawerTab] = useState<"timeline" | "ledger" | "bills" | "orders">(
    "timeline"
  );
  const [ledger, setLedger] = useState<UdhaarLedgerEntry[]>([]);
  const [custBills, setCustBills] = useState<FullBill[]>([]);
  const [custOrders, setCustOrders] = useState<FullOrder[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [refreshingDrawer, setRefreshingDrawer] = useState(false);

  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState<"cash" | "upi">("cash");
  const [payNote, setPayNote] = useState("");
  const [paying, setPaying] = useState(false);

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjType, setAdjType] = useState<"adjustment_debit" | "adjustment_credit">(
    "adjustment_debit"
  );
  const [adjAmount, setAdjAmount] = useState("");
  const [adjNote, setAdjNote] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  // Instant in-memory cache so reopening any customer renders in 0ms
  const cacheRef = useRef<Map<string, Customer360Snapshot>>(new Map());
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selected?.id ?? null;

  // Live present-time totals across ALL customers
  const totals = useMemo(() => {
    let totalDue = 0;
    let totalAdvance = 0;
    let dueCount = 0;
    let settledCount = 0;
    let portalRegisteredCount = 0;
    let lifetimePurchases = 0;

    for (const c of customers) {
      const bal = Number(c.udhaar_balance ?? 0);
      if (bal > 0) {
        totalDue += bal;
        dueCount += 1;
      } else {
        if (bal < 0) totalAdvance += Math.abs(bal);
        settledCount += 1;
      }
      if (c.registered_at) portalRegisteredCount += 1;
      lifetimePurchases += stats[c.id]?.totalPurchases ?? 0;
    }

    return {
      totalDue: roundMoney(totalDue),
      totalAdvance: roundMoney(totalAdvance),
      dueCount,
      settledCount,
      portalRegisteredCount,
      totalCustomers: customers.length,
      lifetimePurchases: roundMoney(lifetimePurchases),
    };
  }, [customers, stats]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, "");
    return customers
      .filter((c) => {
        const bal = Number(c.udhaar_balance ?? 0);
        if (filter === "due" && bal <= 0) return false;
        if (filter === "settled" && bal > 0) return false;
        if (filter === "portal" && !c.registered_at) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.username?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => Number(b.udhaar_balance) - Number(a.udhaar_balance));
  }, [customers, query, filter]);

  // Unified chronological timeline combining purchases (bills & orders), payments & adjustments
  const timeline = useMemo<TimelineEvent[]>(() => {
    const events: TimelineEvent[] = [];
    const billedOrderIds = new Set<string>();

    for (const b of custBills) {
      if (b.order_id) billedOrderIds.add(b.order_id);
      const itemText = (b.bill_items ?? [])
        .map((i) => `${i.product_name_snapshot} × ${formatQty(Number(i.qty), i.unit_snapshot)}`)
        .join(", ");
      const isDue = Number(b.udhaar_amount ?? 0) > 0;
      const isPaid = b.payment_status === "paid";
      events.push({
        id: `bill:${b.id}`,
        at: b.billed_at,
        kind: "bill",
        title: `Purchase · ${b.bill_number}`,
        subtitle: `${b.payment_method.toUpperCase()} · ${b.payment_status.toUpperCase()}${
          Number(b.previous_balance ?? 0) > 0 || Number(b.new_balance ?? 0) > 0
            ? ` · Prev ${formatINR(Number(b.previous_balance ?? 0))} → New ${formatINR(
                Number(b.new_balance ?? 0)
              )}`
            : ""
        }`,
        amount: Number(b.total_amount),
        sign: isDue ? "+" : "",
        balanceAfter:
          b.new_balance !== undefined && b.new_balance !== null ? Number(b.new_balance) : null,
        badge: isPaid ? "PAID" : isDue ? `DUE ${formatINR(Number(b.udhaar_amount))}` : "UNPAID",
        badgeTone: isPaid ? "emerald" : isDue ? "rose" : "amber",
        itemsSummary: itemText || undefined,
      });
    }

    for (const o of custOrders) {
      // Avoid duplicating completed orders that already appear as a bill above
      if (billedOrderIds.has(o.id)) continue;
      const src = sourceLabel(o.order_source);
      const itemText = (o.order_items ?? [])
        .map((i) => `${i.product_name_snapshot} × ${formatQty(Number(i.qty), i.unit_snapshot)}`)
        .join(", ");
      events.push({
        id: `order:${o.id}`,
        at: o.created_at,
        kind: "order",
        title: `${src.text} Order · ${o.order_number}`,
        subtitle: `${o.status.toUpperCase()} · ${o.payment_method.toUpperCase()} (${o.payment_status.replace(
          /_/g,
          " "
        )})`,
        amount: Number(o.total_amount),
        sign: "",
        badge: src.text,
        badgeTone: o.order_source === "phone" ? "teal" : o.order_source === "walk_in" ? "violet" : "slate",
        itemsSummary: itemText || undefined,
      });
    }

    for (const e of ledger) {
      // Skip debit_sale entries already represented by their bill row in the unified timeline
      if (e.entry_type === "debit_sale" && e.bill_id && custBills.some((b) => b.id === e.bill_id)) {
        continue;
      }
      const isCredit =
        e.entry_type === "credit_payment" || e.entry_type === "adjustment_credit";
      events.push({
        id: `ledger:${e.id}`,
        at: e.created_at,
        kind:
          e.entry_type === "credit_payment"
            ? "payment"
            : e.entry_type === "adjustment_credit"
            ? "adjustment_credit"
            : e.entry_type === "adjustment_debit"
            ? "adjustment_debit"
            : "debit_sale",
        title:
          e.entry_type === "credit_payment"
            ? `Payment Received${e.payment_mode ? ` (${e.payment_mode.toUpperCase()})` : ""}`
            : e.entry_type === "adjustment_credit"
            ? "Balance Reduced / Discount"
            : e.entry_type === "adjustment_debit"
            ? "Opening / Manual Due Added"
            : "Udhaar Debit",
        subtitle: e.note || (isCredit ? "Credited to ledger" : "Added to balance"),
        amount: Number(e.amount),
        sign: isCredit ? "-" : "+",
        balanceAfter: Number(e.balance_after),
        badge: isCredit ? "PAID" : "DUE",
        badgeTone: isCredit ? "emerald" : "rose",
      });
    }

    return events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  }, [custBills, custOrders, ledger]);

  const loadCustomer360 = useCallback(
    async (c: Customer, options?: { silent?: boolean }) => {
      if (!options?.silent) setLoadingLedger(true);
      else setRefreshingDrawer(true);
      try {
        const supabase = createClient();
        const safePhone = c.phone.replace(/[,()]/g, "");
        const [{ data: lData }, { data: bData }, { data: oData }] = await Promise.all([
          supabase
            .from("udhaar_ledger")
            .select("*")
            .eq("shop_id", shop.id)
            .eq("customer_id", c.id)
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("bills")
            .select("*, bill_items(*)")
            .eq("shop_id", shop.id)
            .eq("customer_id", c.id)
            .order("billed_at", { ascending: false })
            .limit(60),
          supabase
            .from("orders")
            .select("*, order_items(*)")
            .eq("shop_id", shop.id)
            .or(`customer_id.eq.${c.id},customer_phone.eq.${safePhone}`)
            .order("created_at", { ascending: false })
            .limit(60),
        ]);

        const snapshot: Customer360Snapshot = {
          ledger: (lData ?? []) as UdhaarLedgerEntry[],
          bills: (bData ?? []) as FullBill[],
          orders: (oData ?? []) as FullOrder[],
          fetchedAt: Date.now(),
        };
        cacheRef.current.set(c.id, snapshot);

        if (selectedIdRef.current === c.id) {
          setLedger(snapshot.ledger);
          setCustBills(snapshot.bills);
          setCustOrders(snapshot.orders);
        }

        // Update quick summary stats for this customer immediately
        const completedBills = snapshot.bills.filter((b) => b.status === "completed");
        const lastBillAt = completedBills[0]?.billed_at ?? null;
        const lastOrdAt = snapshot.orders[0]?.updated_at ?? null;
        const latestAt =
          lastBillAt && lastOrdAt
            ? lastBillAt > lastOrdAt
              ? lastBillAt
              : lastOrdAt
            : lastBillAt || lastOrdAt;
        setStats((prev) => ({
          ...prev,
          [c.id]: {
            billsCount: completedBills.length,
            ordersCount: snapshot.orders.length,
            totalPurchases: roundMoney(
              completedBills.reduce((s, b) => s + Number(b.total_amount ?? 0), 0)
            ),
            totalPaid: roundMoney(
              completedBills.reduce((s, b) => s + Number(b.paid_amount ?? 0), 0)
            ),
            lastActivityAt: latestAt,
          },
        }));
      } finally {
        setLoadingLedger(false);
        setRefreshingDrawer(false);
      }
    },
    [shop.id]
  );

  // Supabase Realtime: keep ALL balances & active customer history live in real time
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`udhaar-live-${shop.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "customers",
          filter: `shop_id=eq.${shop.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as Customer;
            setCustomers((prev) => (prev.some((c) => c.id === row.id) ? prev : [...prev, row]));
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as Customer;
            setCustomers((prev) => prev.map((c) => (c.id === row.id ? { ...c, ...row } : c)));
            setSelected((prev) => (prev && prev.id === row.id ? { ...prev, ...row } : prev));
          } else if (payload.eventType === "DELETE") {
            const old = payload.old as { id?: string };
            if (old.id) {
              setCustomers((prev) => prev.filter((c) => c.id !== old.id));
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "udhaar_ledger",
          filter: `shop_id=eq.${shop.id}`,
        },
        (payload) => {
          const entry = payload.new as UdhaarLedgerEntry;
          cacheRef.current.delete(entry.customer_id);
          if (selectedIdRef.current === entry.customer_id) {
            setLedger((prev) => (prev.some((e) => e.id === entry.id) ? prev : [entry, ...prev]));
          }
        }
      )
      .subscribe((status) => {
        setLiveStatus(status === "SUBSCRIBED" ? "live" : "syncing");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [shop.id]);

  async function openLedger(c: Customer) {
    setSelected(c);
    setDrawerTab("timeline");
    setError(null);
    setNotice(null);
    setPayAmount("");
    setPayNote("");
    setAdjOpen(false);

    const cached = cacheRef.current.get(c.id);
    if (cached) {
      // Instant 0ms render from cache, then refresh silently in background
      setLedger(cached.ledger);
      setCustBills(cached.bills);
      setCustOrders(cached.orders);
      await loadCustomer360(c, { silent: true });
    } else {
      setLedger([]);
      setCustBills([]);
      setCustOrders([]);
      await loadCustomer360(c);
    }
  }

  async function handleRefreshAll() {
    setLiveStatus("syncing");
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from("customers")
        .select("*")
        .eq("shop_id", shop.id)
        .eq("is_active", true)
        .order("udhaar_balance", { ascending: false });
      if (data) setCustomers(data as Customer[]);
      if (selected) {
        const fresh = (data as Customer[] | null)?.find((c) => c.id === selected.id) ?? selected;
        setSelected(fresh);
        await loadCustomer360(fresh, { silent: true });
      }
    } finally {
      setLiveStatus("live");
    }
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
    const created = data as Customer;
    setCustomers((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
    setStats((prev) => ({
      ...prev,
      [created.id]: {
        billsCount: 0,
        ordersCount: 0,
        totalPurchases: 0,
        totalPaid: 0,
        lastActivityAt: created.created_at,
      },
    }));
    setAddOpen(false);
    setName("");
    setPhone("");
    setAddress("");
    setNotice(
      created.username
        ? `Added ${created.name} automatically to Customer Portal (@${created.username})!`
        : `Added ${created.name}! Run migration 0016 to auto-assign @username.`
    );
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

    const prevBal = Number(selected.udhaar_balance);
    const optimisticBal = roundMoney(prevBal - parsed.data.amount);
    setPaying(true);

    // Optimistic instant UI update (0ms latency feel)
    setCustomers((prev) =>
      prev.map((c) => (c.id === selected.id ? { ...c, udhaar_balance: optimisticBal } : c))
    );
    setSelected((prev) => (prev ? { ...prev, udhaar_balance: optimisticBal } : null));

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
          ? `Payment saved! Auto-settled ${res.bills_settled} bill(s) & updated Customer Portal balance.`
          : "Payment recorded & Customer Portal balance updated!"
      );
      await loadCustomer360({ ...selected, udhaar_balance: updatedBal }, { silent: true });
    } catch (err) {
      // Revert optimistic update on failure
      setCustomers((prev) =>
        prev.map((c) => (c.id === selected.id ? { ...c, udhaar_balance: prevBal } : c))
      );
      setSelected((prev) => (prev ? { ...prev, udhaar_balance: prevBal } : null));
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
      setNotice("Customer balance adjusted & synced to portal!");
      await loadCustomer360({ ...selected, udhaar_balance: updatedBal }, { silent: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Adjustment failed");
    } finally {
      setAdjusting(false);
    }
  }

  function buildPortalShareUrl(c: Customer): string {
    const portalUrl = `${PORTAL_BASE_URL}/s/${shop.slug}/account`;
    const msg = `Hi ${c.name}! Your account at ${shop.name} is ready on KiranaMitra.\n${
      c.username ? `Username: @${c.username}\n` : ""
    }Mobile: ${c.phone}\nCurrent Balance: ${formatINR(
      Number(c.udhaar_balance)
    )}\nView your bills, orders & balance anytime here:\n${portalUrl}`;
    return buildWhatsAppUrl(c.phone, msg);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">{t("udhaar.title")}</h2>
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                liveStatus === "live" ? "bg-emerald-500" : "bg-amber-400 animate-pulse"
              }`}
            />
            {liveStatus === "live" ? "Live balance sync" : "Syncing..."} · All offline &amp; online
            customers auto-added to Customer Portal
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshAll}
            title="Refresh balances"
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 min-h-[44px] min-w-[44px] inline-flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${liveStatus === "syncing" ? "animate-spin" : ""}`} />
          </button>
          <Button onClick={() => setAddOpen(true)} disabled={!isWritable}>
            <Plus className="h-4 w-4" />
            <span>{t("udhaar.addCustomer")}</span>
          </Button>
        </div>
      </div>

      {/* Global toast / notice when drawer is closed */}
      {notice && !selected && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Live Present Balance Summary Hero Banner */}
      <section className="card-hero rounded-3xl p-5 text-white space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-200">
              Total Present Balance Due (All Customers)
            </p>
            <p className="mt-1 text-3xl sm:text-4xl font-black tracking-tight tabular-nums">
              {formatINR(totals.totalDue)}
            </p>
            {totals.totalAdvance > 0 && (
              <p className="mt-1 text-xs font-semibold text-emerald-300 tabular-nums">
                Advance / Credit held: {formatINR(totals.totalAdvance)}
              </p>
            )}
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2 text-right tabular-nums">
            <p className="text-[10px] font-bold uppercase tracking-wider text-teal-200">
              Recorded Purchases
            </p>
            <p className="text-base font-extrabold">{formatINR(totals.lifetimePurchases)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
          <div className="rounded-2xl bg-white/10 px-3 py-2">
            <p className="text-[10px] text-teal-200 uppercase font-bold">Total Customers</p>
            <p className="text-base font-extrabold">{totals.totalCustomers}</p>
          </div>
          <div className="rounded-2xl bg-rose-500/25 border border-rose-300/20 px-3 py-2">
            <p className="text-[10px] text-rose-100 uppercase font-bold">With Due</p>
            <p className="text-base font-extrabold">{totals.dueCount}</p>
          </div>
          <div className="rounded-2xl bg-emerald-500/20 border border-emerald-300/20 px-3 py-2">
            <p className="text-[10px] text-emerald-100 uppercase font-bold">Settled</p>
            <p className="text-base font-extrabold">{totals.settledCount}</p>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2">
            <p className="text-[10px] text-teal-200 uppercase font-bold">Online Active</p>
            <p className="text-base font-extrabold">{totals.portalRegisteredCount}</p>
          </div>
        </div>
      </section>

      {/* Search & Filter Chips */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer name, mobile, or @username..."
            className="w-full rounded-2xl border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm min-h-[44px]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", `All (${totals.totalCustomers})`],
              ["due", `Due Now (${totals.dueCount})`],
              ["settled", `Settled (${totals.settledCount})`],
              ["portal", `Portal Active (${totals.portalRegisteredCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                filter === key
                  ? "bg-teal-800 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Customer List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-2 text-sm font-bold text-slate-700">No matching customers</p>
        </div>
      ) : (
        <div className="card-3d divide-y divide-slate-100 rounded-2xl overflow-hidden">
          {filtered.map((c) => {
            const bal = Number(c.udhaar_balance);
            const st = stats[c.id];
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
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50/90 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => openLedger(c)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-extrabold text-slate-900">{c.name}</p>
                    {c.username && (
                      <span className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                        @{c.username}
                      </span>
                    )}
                    {c.registered_at ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700">
                        <UserCheck className="h-2.5 w-2.5" /> ONLINE
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                        PORTAL READY
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {c.phone}
                    {st
                      ? ` · ${st.billsCount} bill(s) · ${st.ordersCount} order(s) · ${formatINR(
                          st.totalPurchases
                        )}`
                      : ""}
                  </p>
                  {st?.lastActivityAt && (
                    <p className="mt-0.5 text-[10px] text-slate-400 inline-flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      Last updated {formatShortTime(st.lastActivityAt)}
                    </p>
                  )}
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openLedger(c)}
                    className="text-right cursor-pointer"
                  >
                    <p
                      className={`text-sm font-black tabular-nums ${
                        bal > 0 ? "text-rose-600" : bal < 0 ? "text-teal-700" : "text-emerald-700"
                      }`}
                    >
                      {formatINR(bal)}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400">
                      {bal > 0 ? "DUE" : bal < 0 ? "ADVANCE" : "SETTLED"}
                    </p>
                  </button>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Send WhatsApp reminder"
                      className="rounded-xl bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100"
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
            className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {t("udhaar.addCustomer")}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Auto-creates a Customer Portal @username right away
                </p>
              </div>
              <button type="button" onClick={() => setAddOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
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

      {/* Customer 360° Drawer: Unified Timeline + Pay & Ledger + Itemized Bills + All Orders */}
      {selected && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div className="w-full max-w-xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden">
            {/* Sticky Header */}
            <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-base font-extrabold text-slate-900 truncate">
                    {selected.name}
                  </h3>
                  {selected.username && (
                    <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                      @{selected.username}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selected.phone}
                  {selected.address ? ` · ${selected.address}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span
                    className={`rounded-xl px-2.5 py-1 font-black ${
                      Number(selected.udhaar_balance) > 0
                        ? "bg-rose-100 text-rose-700"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    Present Balance: {formatINR(Number(selected.udhaar_balance))}
                  </span>
                  <span className="rounded-xl bg-white border border-slate-200 px-2.5 py-1 font-bold text-slate-700">
                    Purchases: {formatINR(stats[selected.id]?.totalPurchases ?? 0)}
                  </span>
                  <a
                    href={buildPortalShareUrl(selected)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-2.5 py-1 font-bold text-white hover:bg-teal-800"
                  >
                    <Share2 className="h-3 w-3" /> Share Portal
                  </a>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => loadCustomer360(selected, { silent: true })}
                  title="Refresh history"
                  className="rounded-xl p-2 text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshingDrawer ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl p-2 text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="shrink-0 flex border-b border-slate-200 bg-white overflow-x-auto">
              {(
                [
                  ["timeline", `All History (${timeline.length})`],
                  ["ledger", `Pay & Ledger (${ledger.length})`],
                  ["bills", `Bills (${custBills.length})`],
                  ["orders", `Orders (${custOrders.length})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDrawerTab(k)}
                  className={`flex-1 whitespace-nowrap py-2.5 px-3 text-xs font-extrabold border-b-2 transition cursor-pointer ${
                    drawerTab === k
                      ? "border-teal-700 text-teal-800 bg-teal-50/40"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto">
              {error && (
                <p className="mx-4 mt-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {error}
                </p>
              )}
              {notice && (
                <p className="mx-4 mt-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">
                  {notice}
                </p>
              )}

              {/* Quick Pay Bar always visible on Timeline & Ledger tabs */}
              {(drawerTab === "timeline" || drawerTab === "ledger") && (
                <form
                  onSubmit={handleRecordPayment}
                  className="p-4 border-b border-slate-100 bg-white space-y-2.5"
                >
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <Input
                        label="Record Payment Received (₹)"
                        type="number"
                        step="0.01"
                        min="1"
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder={
                          Number(selected.udhaar_balance) > 0
                            ? `Due: ${Number(selected.udhaar_balance)}`
                            : "Amount ₹"
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Mode
                      </label>
                      <select
                        value={payMode}
                        onChange={(e) => setPayMode(e.target.value as "cash" | "upi")}
                        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-sm min-h-[44px]"
                      >
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Note (optional: part payment, settled bill)"
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs min-h-[40px]"
                    />
                    <Button type="submit" size="sm" disabled={paying || !isWritable}>
                      <IndianRupee className="h-3.5 w-3.5" />
                      {paying ? "Saving..." : "Save Paid"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAdjOpen((v) => !v)}
                      disabled={!isWritable}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </form>
              )}

              {adjOpen && (drawerTab === "timeline" || drawerTab === "ledger") && (
                <form
                  onSubmit={handleAdjustBalance}
                  className="p-4 bg-slate-50 border-b border-slate-200 space-y-2.5"
                >
                  <p className="text-xs font-extrabold text-slate-800">
                    Manual Balance Adjustment (Opening Balance / Discount)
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

              {/* Tab 1: Unified Chronological Timeline */}
              {drawerTab === "timeline" && (
                <div className="p-4 space-y-2">
                  {loadingLedger ? (
                    <p className="py-8 text-center text-xs text-slate-400">
                      Loading complete history...
                    </p>
                  ) : timeline.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-400">
                      No purchases, orders, or payments recorded for this customer yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {timeline.map((ev) => {
                        const isCredit = ev.sign === "-";
                        const isDebit = ev.sign === "+";
                        const toneMap = {
                          emerald: "bg-emerald-100 text-emerald-800",
                          rose: "bg-rose-100 text-rose-700",
                          amber: "bg-amber-100 text-amber-800",
                          teal: "bg-teal-100 text-teal-800",
                          violet: "bg-violet-100 text-violet-800",
                          slate: "bg-slate-100 text-slate-700",
                        };
                        return (
                          <div
                            key={ev.id}
                            className="rounded-2xl border border-slate-100 bg-white p-3 flex items-start justify-between gap-3"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div
                                className={`mt-0.5 rounded-xl p-1.5 shrink-0 ${
                                  ev.kind === "payment" || ev.kind === "adjustment_credit"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : ev.kind === "bill"
                                    ? "bg-teal-50 text-teal-700"
                                    : ev.kind === "order"
                                    ? "bg-violet-50 text-violet-700"
                                    : "bg-rose-50 text-rose-600"
                                }`}
                              >
                                {ev.kind === "payment" || ev.kind === "adjustment_credit" ? (
                                  <ArrowDownLeft className="h-3.5 w-3.5" />
                                ) : ev.kind === "bill" ? (
                                  <Receipt className="h-3.5 w-3.5" />
                                ) : ev.kind === "order" ? (
                                  <ClipboardList className="h-3.5 w-3.5" />
                                ) : (
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-xs font-extrabold text-slate-900">
                                    {ev.title}
                                  </p>
                                  {ev.badge && (
                                    <span
                                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                                        toneMap[ev.badgeTone ?? "slate"]
                                      }`}
                                    >
                                      {ev.badge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">{ev.subtitle}</p>
                                {ev.itemsSummary && (
                                  <p className="text-[11px] font-medium text-slate-700 mt-1 line-clamp-2">
                                    Items: {ev.itemsSummary}
                                  </p>
                                )}
                                <p className="text-[10px] text-slate-400 mt-1">
                                  {new Date(ev.at).toLocaleString("en-IN")}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <p
                                className={`text-sm font-black ${
                                  isCredit
                                    ? "text-emerald-700"
                                    : isDebit
                                    ? "text-rose-600"
                                    : "text-slate-900"
                                }`}
                              >
                                {ev.sign}
                                {formatINR(ev.amount)}
                              </p>
                              {ev.balanceAfter !== undefined && ev.balanceAfter !== null && (
                                <p className="text-[10px] font-semibold text-slate-400">
                                  Bal: {formatINR(ev.balanceAfter)}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Pure Ledger History */}
              {drawerTab === "ledger" && (
                <div className="p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Ledger Entries (Immutable Audit Trail)
                  </h4>
                  {loadingLedger ? (
                    <p className="text-xs text-slate-400">Loading...</p>
                  ) : ledger.length === 0 ? (
                    <p className="text-xs text-slate-400">No ledger entries yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {ledger.map((e) => {
                        const isCredit =
                          e.entry_type === "credit_payment" ||
                          e.entry_type === "adjustment_credit";
                        return (
                          <div
                            key={e.id}
                            className="flex items-center justify-between py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-bold text-slate-800">
                                {isCredit ? "Payment / Credit" : "Udhaar / Debit"}
                                {e.payment_mode ? ` (${e.payment_mode.toUpperCase()})` : ""}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {new Date(e.created_at).toLocaleString("en-IN")}
                                {e.note ? ` · ${e.note}` : ""}
                              </p>
                            </div>
                            <div className="text-right tabular-nums">
                              <p
                                className={`font-extrabold ${
                                  isCredit ? "text-emerald-700" : "text-rose-600"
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
              )}

              {/* Tab 3: Itemized Bills */}
              {drawerTab === "bills" && (
                <div className="p-4 space-y-2.5">
                  {loadingLedger ? (
                    <p className="text-xs text-slate-400">Loading...</p>
                  ) : custBills.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No bills linked to this customer yet.
                    </p>
                  ) : (
                    custBills.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-extrabold text-slate-900">
                              {b.bill_number}{" "}
                              <span
                                className={`ml-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                                  b.payment_status === "paid"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : b.payment_status === "partial"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-100 text-rose-700"
                                }`}
                              >
                                {b.payment_status}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {new Date(b.billed_at).toLocaleString("en-IN")} ·{" "}
                              {b.payment_method.toUpperCase()} · Paid{" "}
                              {formatINR(Number(b.paid_amount))}
                              {Number(b.udhaar_amount) > 0 &&
                                ` · Due ${formatINR(Number(b.udhaar_amount))}`}
                            </p>
                          </div>
                          <span className="font-black text-slate-900 tabular-nums">
                            {formatINR(Number(b.total_amount))}
                          </span>
                        </div>
                        {(b.bill_items?.length ?? 0) > 0 && (
                          <div className="rounded-xl bg-slate-50 p-2 space-y-1">
                            {b.bill_items!.map((it) => (
                              <div
                                key={it.id}
                                className="flex justify-between text-[11px] text-slate-700 tabular-nums"
                              >
                                <span>
                                  {it.product_name_snapshot} ×{" "}
                                  {formatQty(Number(it.qty), it.unit_snapshot)}
                                </span>
                                <span className="font-bold">
                                  {formatINR(Number(it.line_total))}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Tab 4: All Orders (QR, Phone, Walk-in) */}
              {drawerTab === "orders" && (
                <div className="p-4 space-y-2.5">
                  {loadingLedger ? (
                    <p className="text-xs text-slate-400">Loading...</p>
                  ) : custOrders.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No QR, Phone, or Walk-in orders yet.
                    </p>
                  ) : (
                    custOrders.map((o) => {
                      const src = sourceLabel(o.order_source);
                      return (
                        <div
                          key={o.id}
                          className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-extrabold text-slate-900 flex flex-wrap items-center gap-1">
                                <span>{o.order_number}</span>
                                <span className="rounded-full bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[9px] font-extrabold text-teal-800">
                                  {src.text}
                                </span>
                                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-700">
                                  {o.status}
                                </span>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                    o.payment_status === "paid"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {o.payment_method} · {o.payment_status.replace(/_/g, " ")}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Ordered: {new Date(o.created_at).toLocaleString("en-IN")} · Updated:{" "}
                                {new Date(o.updated_at).toLocaleString("en-IN")}
                              </p>
                            </div>
                            <span className="font-black text-slate-900 tabular-nums">
                              {formatINR(Number(o.total_amount))}
                            </span>
                          </div>
                          {(o.order_items?.length ?? 0) > 0 && (
                            <div className="rounded-xl bg-slate-50 p-2 space-y-1">
                              {o.order_items!.map((it) => (
                                <div
                                  key={it.id}
                                  className="flex justify-between text-[11px] text-slate-700 tabular-nums"
                                >
                                  <span>
                                    {it.product_name_snapshot} ×{" "}
                                    {formatQty(Number(it.qty), it.unit_snapshot)}
                                  </span>
                                  <span className="font-bold">
                                    {formatINR(Number(it.line_total))}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
