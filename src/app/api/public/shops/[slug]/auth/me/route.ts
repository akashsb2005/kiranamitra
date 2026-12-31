import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getCustomerSessionFromCookies } from "@/lib/customer-auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const session = await getCustomerSessionFromCookies(slug);
  if (!session) {
    return NextResponse.json({ customer: null });
  }

  const admin = createAdminSupabaseClient();
  const { data: customer } = await admin
    .from("customers")
    .select("id, name, phone, username, email, address, udhaar_balance, registered_at")
    .eq("id", session.customerId)
    .eq("shop_id", session.shopId)
    .maybeSingle();

  if (!customer) {
    return NextResponse.json({ customer: null });
  }

  // Strictly customer-safe columns ONLY — NEVER expose buy_price, cost_total, or profit!
  const [{ data: orders }, { data: bills }, { data: ledger }] = await Promise.all([
    admin
      .from("orders")
      .select(
        "id, order_number, customer_order_seq, status, payment_method, payment_status, subtotal, gst_total, total_amount, fulfillment_type, delivery_address, bill_id, created_at, order_items(id, product_name_snapshot, unit_snapshot, qty, unit_sell_price, gst_rate, gst_amount, line_total)"
      )
      .eq("shop_id", session.shopId)
      .eq("customer_id", customer.id)
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("bills")
      .select(
        "id, bill_number, payment_method, payment_status, subtotal, discount_amount, gst_total, total_amount, paid_amount, udhaar_amount, previous_balance, new_balance, billed_at, status, bill_items(id, product_name_snapshot, unit_snapshot, qty, unit_sell_price, gst_rate, gst_amount, line_total)"
      )
      .eq("shop_id", session.shopId)
      .eq("customer_id", customer.id)
      .eq("status", "completed")
      .order("billed_at", { ascending: false })
      .limit(30),
    admin
      .from("udhaar_ledger")
      .select("id, entry_type, amount, balance_after, payment_mode, note, created_at")
      .eq("shop_id", session.shopId)
      .eq("customer_id", customer.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({
    customer: {
      ...customer,
      udhaar_balance: Number(customer.udhaar_balance ?? 0),
    },
    orders: orders ?? [],
    bills: bills ?? [],
    ledger: ledger ?? [],
  });
}
