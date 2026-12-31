import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { publicOrderSchema } from "@/lib/validation/phase2-to-5";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getPaymentProvider } from "@/lib/payments";
import { getCustomerSessionFromCookies } from "@/lib/customer-auth";
import { sendOrderPushToShop } from "@/lib/push/send-order-push";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const ip = getClientIp(request);

    // Generous abuse/bot guard (allows unlimited normal ordering & rapid testing)
    const ipLimit = await checkRateLimit(`order:ip:${slug}:${ip}`, 120, 60);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many rapid requests. Please wait a few seconds and try again." },
        { status: 429 }
      );
    }

    const raw = await request.text();
    if (raw.length > 32_768) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    const json = JSON.parse(raw);
    const parsed = publicOrderSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details" },
        { status: 400 }
      );
    }

    // Require registered signed-in customer session for Pay Later (Udhaar Ledger)
    const customerSession = await getCustomerSessionFromCookies(slug);
    if (parsed.data.payment_method === "udhaar" && !customerSession) {
      return NextResponse.json(
        {
          error:
            "Please register or sign in to your Customer Account first to use Pay Later (Udhaar Ledger).",
          requires_auth: true,
        },
        { status: 401 }
      );
    }

    // Per-phone anti-bot guard only (unlimited normal orders per customer)
    const phoneLimit = await checkRateLimit(
      `order:phone:${slug}:${parsed.data.customer_phone}`,
      60,
      60
    );
    if (!phoneLimit.allowed) {
      return NextResponse.json(
        { error: "Please wait a few seconds before placing the next order." },
        { status: 429 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { data, error } = await admin.rpc("place_customer_order", {
      p_shop_slug: slug,
      p_client_request_id: parsed.data.client_request_id,
      p_customer_name: parsed.data.customer_name,
      p_customer_phone: parsed.data.customer_phone,
      p_fulfillment_type: parsed.data.fulfillment_type,
      p_delivery_address: parsed.data.delivery_address || null,
      p_payment_method: parsed.data.payment_method,
      p_items: parsed.data.items,
      p_note: parsed.data.note || null,
      p_customer_id: customerSession?.customerId || null,
      p_customer_email: parsed.data.customer_email || null,
    });

    if (error) {
      const msg = error.message;
      const status = msg.includes("SHOP_NOT_FOUND")
        ? 404
        : msg.includes("ORDERS_PAUSED") || msg.includes("SHOP_UNAVAILABLE")
        ? 503
        : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    const order = data as {
      order_id: string;
      order_number: string;
      customer_id?: string | null;
      customer_username?: string | null;
      previous_balance?: number;
      subtotal?: number;
      gst_total?: number;
      total_amount: number;
      payment_status: string;
      payment_method: "upi" | "cash" | "udhaar";
      upi_id?: string | null;
      upi_payee_name?: string | null;
    };

    const payment =
      order.payment_method === "udhaar"
        ? {
            provider: "udhaar",
            method: "udhaar" as const,
            autoVerifiable: false,
            isPaid: false,
            note: "Pay Later selected — this bill will be added to your Udhaar Ledger when the shop completes your order.",
          }
        : getPaymentProvider(order.payment_method === "upi" ? "manual_upi" : "cash").initiate({
            orderNumber: order.order_number,
            amount: Number(order.total_amount),
            shopName: order.upi_payee_name || slug,
            upiId: order.upi_id,
            upiPayeeName: order.upi_payee_name,
          });

    // Compute isolated per-customer order sequence (Customer sees "Order #1", #2, #3... NOT shop total!)
    const { data: orderMeta } = await admin
      .from("orders")
      .select("shop_id, customer_id, customer_phone, customer_order_seq, created_at")
      .eq("id", order.order_id)
      .maybeSingle();

    let customerSeq = Number(orderMeta?.customer_order_seq ?? 0);
    if (!customerSeq && orderMeta?.shop_id) {
      const countQuery = admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", orderMeta.shop_id)
        .lte("created_at", orderMeta.created_at);
      if (orderMeta.customer_id) {
        countQuery.eq("customer_id", orderMeta.customer_id);
      } else {
        countQuery.eq("customer_phone", orderMeta.customer_phone);
      }
      const { count } = await countQuery;
      customerSeq = Math.max(1, count ?? 1);
    }
    const customerOrderLabel = `Order #${customerSeq || 1}`;

    // Re-build payment reference using customer's OWN order label (no shop-wide order count leaked!)
    const safePayment =
      order.payment_method === "udhaar"
        ? payment
        : getPaymentProvider(order.payment_method === "upi" ? "manual_upi" : "cash").initiate({
            orderNumber: `ORDER-${customerSeq || 1}`,
            amount: Number(order.total_amount),
            shopName: order.upi_payee_name || slug,
            upiId: order.upi_id,
            upiPayeeName: order.upi_payee_name,
          });

    // Owner push notification keeps internal shop order_number (ORD-XXXX)
    if (orderMeta?.shop_id) {
      await sendOrderPushToShop({
        shopId: orderMeta.shop_id,
        orderNumber: order.order_number,
        customerName: parsed.data.customer_name,
        totalAmount: Number(order.total_amount),
        paymentMethod: order.payment_method,
        reason: "new_order",
      });
    }

    return NextResponse.json({
      ok: true,
      order: {
        order_id: order.order_id,
        order_number: customerOrderLabel,
        customer_order_seq: customerSeq || 1,
        customer_username: order.customer_username ?? null,
        previous_balance: Number(order.previous_balance ?? 0),
        subtotal: Number(order.subtotal ?? order.total_amount),
        gst_total: Number(order.gst_total ?? 0),
        total_amount: Number(order.total_amount),
        payment_status: order.payment_status,
        payment_method: order.payment_method,
      },
      payment: safePayment,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not place order" },
      { status: 500 }
    );
  }
}
