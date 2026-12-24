import crypto from "node:crypto";
import type { SubscriptionStatus } from "@/types/database";

/**
 * Verifies a Razorpay webhook HMAC-SHA256 signature against the exact raw body.
 * Uses constant-time comparison to prevent timing side-channel attacks.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature || !secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Maps Razorpay subscription webhook event names to our internal subscription_status enum.
 */
export function mapRazorpayEventToStatus(eventType: string): SubscriptionStatus | null {
  switch (eventType) {
    case "subscription.authenticated":
    case "subscription.activated":
    case "subscription.charged":
    case "subscription.resumed":
      return "active";
    case "subscription.pending":
    case "payment.failed":
      return "past_due";
    case "subscription.halted":
    case "subscription.paused":
      return "halted";
    case "subscription.cancelled":
      return "cancelled";
    case "subscription.completed":
    case "subscription.expired":
      return "expired";
    default:
      return null;
  }
}

/**
 * Creates a ₹299/month Razorpay Subscription via Razorpay REST API.
 * Requires RAZORPAY_KEY_ID/SECRET and RAZORPAY_PLAN_ID_MONTHLY.
 */
export async function createRazorpaySubscription(params: {
  shopId: string;
  shopName: string;
  ownerEmail?: string | null;
  phone: string;
}): Promise<{ id: string; short_url?: string }> {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const planId = process.env.RAZORPAY_PLAN_ID_MONTHLY;

  if (!keyId || !keySecret || !planId) {
    throw new Error("Razorpay environment variables are not configured.");
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/subscriptions", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      plan_id: planId,
      total_count: 120, // 10 years monthly
      customer_notify: 1,
      notes: {
        shop_id: params.shopId,
        shop_name: params.shopName,
        owner_email: params.ownerEmail ?? "",
        phone: params.phone,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Razorpay API error (${res.status}): ${errText}`);
  }

  return (await res.json()) as { id: string; short_url?: string };
}

