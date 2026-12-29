import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  mapRazorpayEventToStatus,
  verifyRazorpayWebhookSignature,
} from "@/lib/razorpay";

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "RAZORPAY_WEBHOOK_SECRET is not configured" },
      { status: 500 }
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as {
    id?: string;
    event: string;
    payload?: {
      subscription?: {
        entity?: {
          id?: string;
          status?: string;
          customer_id?: string;
          current_end?: number;
          notes?: { shop_id?: string };
        };
      };
      payment?: {
        entity?: {
          amount?: number;
        };
      };
    };
  };

  const eventId =
    request.headers.get("x-razorpay-event-id") ||
    event.id ||
    `${event.event}:${event.payload?.subscription?.entity?.id ?? "unknown"}:${Date.now()}`;

  const admin = createAdminSupabaseClient();

  // Idempotency check — ignore duplicate Razorpay webhook deliveries
  const { data: existing } = await admin
    .from("subscription_events")
    .select("id")
    .eq("event_id", eventId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  const subEntity = event.payload?.subscription?.entity;
  const subId = subEntity?.id ?? null;
  let shopId = subEntity?.notes?.shop_id ?? null;

  if (!shopId && subId) {
    const { data: shopRow } = await admin
      .from("shops")
      .select("id")
      .eq("razorpay_subscription_id", subId)
      .maybeSingle();
    shopId = shopRow?.id ?? null;
  }

  await admin.from("subscription_events").insert({
    shop_id: shopId,
    provider: "razorpay",
    event_id: eventId,
    event_type: event.event,
    status: subEntity?.status ?? null,
    amount_paise: event.payload?.payment?.entity?.amount ?? null,
    payload: event as unknown as Record<string, unknown>,
  });

  const nextStatus = mapRazorpayEventToStatus(event.event);
  if (shopId && nextStatus) {
    const periodEnd = subEntity?.current_end
      ? new Date(subEntity.current_end * 1000).toISOString()
      : undefined;

    const updatePayload: Record<string, unknown> = {
      subscription_status: nextStatus,
    };
    if (nextStatus === "active") {
      updatePayload.is_active = true;
      updatePayload.accept_public_orders = true;
    }
    if (subId) updatePayload.razorpay_subscription_id = subId;
    if (subEntity?.customer_id) updatePayload.razorpay_customer_id = subEntity.customer_id;
    if (periodEnd) updatePayload.current_period_end = periodEnd;

    await admin.from("shops").update(updatePayload).eq("id", shopId);
  }

  return NextResponse.json({ ok: true });
}

