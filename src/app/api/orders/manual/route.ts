import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { indianPhoneSchema } from "@/lib/validation/schemas";

const manualOrderSchema = z.object({
  shop_id: z.string().uuid(),
  client_request_id: z.string().uuid(),
  order_source: z.enum(["phone", "walk_in"]).default("phone"),
  customer_id: z.string().uuid().optional().nullable().or(z.literal("")),
  customer_name: z.string().trim().min(2, "Enter customer name").max(80),
  customer_phone: indianPhoneSchema,
  fulfillment_type: z.enum(["pickup", "delivery"]).default("pickup"),
  delivery_address: z.string().trim().max(300).optional().or(z.literal("")),
  payment_method: z.enum(["cash", "upi", "udhaar"]),
  mark_paid: z.boolean().default(false),
  note: z.string().trim().max(250).optional().or(z.literal("")),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        qty: z.coerce.number().positive("Quantity must be > 0").max(1000),
      })
    )
    .min(1, "Add at least one item")
    .max(100),
});

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = manualOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc("create_manual_order", {
      p_shop_id: parsed.data.shop_id,
      p_client_request_id: parsed.data.client_request_id,
      p_order_source: parsed.data.order_source,
      p_customer_id: parsed.data.customer_id || null,
      p_customer_name: parsed.data.customer_name,
      p_customer_phone: parsed.data.customer_phone,
      p_fulfillment_type: parsed.data.fulfillment_type,
      p_delivery_address: parsed.data.delivery_address || null,
      p_payment_method: parsed.data.payment_method,
      p_mark_paid: parsed.data.mark_paid,
      p_items: parsed.data.items,
      p_note: parsed.data.note || null,
    });

    if (error) {
      const msg = error.message || "Could not create order";
      if (msg.includes("create_manual_order")) {
        return NextResponse.json(
          { error: "Run migration 0015_manual_phone_orders.sql in Supabase SQL Editor first." },
          { status: 400 }
        );
      }
      const status = msg.includes("FORBIDDEN")
        ? 403
        : msg.includes("SUBSCRIPTION_READ_ONLY")
        ? 402
        : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    const orderId = (data as { order_id: string }).order_id;
    const { data: fullOrder } = await supabase
      .from("orders")
      .select("*, order_items(*), customer:customers(id, username, udhaar_balance)")
      .eq("id", orderId)
      .single();

    return NextResponse.json({ ok: true, result: data, order: fullOrder }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create order" },
      { status: 500 }
    );
  }
}
