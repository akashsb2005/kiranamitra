import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { publicOrderSchema } from "@/lib/validation/phase2-to-5";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getPaymentProvider } from "@/lib/payments";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const ip = getClientIp(request);

    // Rate-limit per IP + shop (max 15 orders per 5 minutes)
    const ipLimit = await checkRateLimit(`order:ip:${slug}:${ip}`, 15, 300);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many orders placed recently. Please wait a few minutes." },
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

    // Per-phone limit (max 6 orders per 10 minutes per shop)
    const phoneLimit = await checkRateLimit(
      `order:phone:${slug}:${parsed.data.customer_phone}`,
      6,
      600
    );
    if (!phoneLimit.allowed) {
      return NextResponse.json(
        { error: "Too many orders for this phone number. Please contact the shop directly." },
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
      total_amount: number;
      payment_status: string;
      payment_method: "upi" | "cash";
      upi_id?: string | null;
      upi_payee_name?: string | null;
    };

    const provider = getPaymentProvider(
      order.payment_method === "upi" ? "manual_upi" : "cash"
    );
    const payment = provider.initiate({
      orderNumber: order.order_number,
      amount: Number(order.total_amount),
      shopName: order.upi_payee_name || slug,
      upiId: order.upi_id,
      upiPayeeName: order.upi_payee_name,
    });

    return NextResponse.json({
      ok: true,
      order: {
        order_id: order.order_id,
        order_number: order.order_number,
        total_amount: order.total_amount,
        payment_status: order.payment_status, // Always 'unpaid' until owner confirms
        payment_method: order.payment_method,
      },
      payment,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not place order" },
      { status: 500 }
    );
  }
}

