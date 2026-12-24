import { NextResponse } from "next/server";
import { getPaymentProvider } from "@/lib/payments";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Modular webhook endpoint for future auto-verified payment gateways
 * (e.g. Razorpay PG, PhonePe, Cashfree). Register a provider with
 * `verifyWebhook()` and this route automatically verifies & confirms orders.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: providerName } = await context.params;
  const provider = getPaymentProvider(providerName);

  if (!provider.verifyWebhook) {
    return NextResponse.json(
      { error: `Provider "${providerName}" does not support automated webhooks.` },
      { status: 501 }
    );
  }

  const rawBody = await request.text();
  const result = await provider.verifyWebhook(rawBody, request.headers);

  if (!result.verified || !result.orderNumber) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  if (result.status === "confirmed") {
    const admin = createAdminSupabaseClient();
    const { data: order } = await admin
      .from("orders")
      .select("id, shop_id, total_amount, payment_status")
      .eq("order_number", result.orderNumber)
      .maybeSingle();

    if (order && order.payment_status !== "paid") {
      await admin
        .from("orders")
        .update({
          payment_status: "paid",
          payment_provider: provider.name,
          payment_ref: result.providerTxnId ?? null,
          paid_confirmed_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      await admin.from("payment_transactions").upsert(
        {
          shop_id: order.shop_id,
          order_id: order.id,
          provider: provider.name,
          provider_txn_id: result.providerTxnId ?? null,
          method: "upi",
          amount: result.amount ?? order.total_amount,
          status: "confirmed",
          raw_payload: result.rawPayload ?? null,
        },
        { onConflict: "provider,provider_txn_id" }
      );
    }
  }

  return NextResponse.json({ ok: true });
}

