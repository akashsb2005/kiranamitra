import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { normalizeIndianPhone } from "@/lib/utils";
import { getPaymentProvider } from "@/lib/payments";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Public sanitized order status endpoint for customers (no login required).
 * Requires BOTH the unguessable order UUID AND matching shop slug (+ optional phone check).
 * Never exposes buy prices, internal IDs, or full delivery addresses.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string; orderId: string }> }
) {
  try {
    const { slug, orderId } = await context.params;
    if (!UUID_RE.test(orderId)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimit(`order-status:${slug}:${ip}`, 60, 60);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const admin = createAdminSupabaseClient();
    const { data: shop } = await admin
      .from("shops")
      .select("id, name, name_local, slug, phone, upi_id, upi_payee_name")
      .eq("slug", slug.toLowerCase())
      .eq("is_active", true)
      .maybeSingle();

    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const { data: order } = await admin
      .from("orders")
      .select(
        "id, order_number, customer_id, customer_order_seq, customer_name, customer_phone, fulfillment_type, payment_method, payment_status, status, total_amount, payment_proof_path, payment_proof_uploaded_at, created_at, updated_at, order_items(product_name_snapshot, unit_snapshot, qty, line_total)"
      )
      .eq("id", orderId)
      .eq("shop_id", shop.id)
      .maybeSingle();

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Optional phone verification when passed (e.g. from tracking form)
    const phoneParam = new URL(request.url).searchParams.get("phone");
    if (phoneParam) {
      const normalized = normalizeIndianPhone(phoneParam);
      if (normalized && normalized !== normalizeIndianPhone(order.customer_phone)) {
        return NextResponse.json({ error: "Phone number does not match this order" }, { status: 403 });
      }
    }

    // Compute isolated per-customer order number (never expose shop-wide cumulative count!)
    let customerSeq = Number(order.customer_order_seq ?? 0);
    if (!customerSeq) {
      const countQuery = admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", shop.id)
        .lte("created_at", order.created_at);
      if (order.customer_id) {
        countQuery.eq("customer_id", order.customer_id);
      } else {
        countQuery.eq("customer_phone", order.customer_phone);
      }
      const { count } = await countQuery;
      customerSeq = Math.max(1, count ?? 1);
    }
    const customerOrderLabel = `Order #${customerSeq}`;

    // Provide UPI payment details if still unpaid so customer can retry paying
    let paymentInfo: { upiUri?: string; upiId?: string } | null = null;
    if (
      order.payment_method === "upi" &&
      order.payment_status !== "paid" &&
      order.status !== "rejected" &&
      order.status !== "cancelled"
    ) {
      const init = getPaymentProvider("manual_upi").initiate({
        orderNumber: `ORDER-${customerSeq}`,
        amount: Number(order.total_amount),
        shopName: shop.upi_payee_name || shop.name,
        upiId: shop.upi_id,
        upiPayeeName: shop.upi_payee_name,
      });
      paymentInfo = { upiUri: init.upiUri, upiId: init.upiId };
    }

    return NextResponse.json(
      {
        ok: true,
        shop: {
          name: shop.name,
          name_local: shop.name_local,
          slug: shop.slug,
          phone: shop.phone,
        },
        order: {
          order_id: order.id,
          order_number: customerOrderLabel,
          customer_order_seq: customerSeq,
          customer_name: order.customer_name,
          fulfillment_type: order.fulfillment_type,
          payment_method: order.payment_method,
          payment_status: order.payment_status,
          status: order.status,
          total_amount: Number(order.total_amount),
          proof_uploaded: Boolean(order.payment_proof_path),
          proof_uploaded_at: order.payment_proof_uploaded_at ?? null,
          created_at: order.created_at,
          updated_at: order.updated_at,
          items: (order.order_items ?? []).map(
            (i: {
              product_name_snapshot: string;
              unit_snapshot: string;
              qty: number;
              line_total: number;
            }) => ({
              name: i.product_name_snapshot,
              unit: i.unit_snapshot,
              qty: Number(i.qty),
              line_total: Number(i.line_total),
            })
          ),
        },
        payment: paymentInfo,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
