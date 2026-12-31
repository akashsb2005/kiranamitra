import * as webpush from "web-push";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/money";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:alerts@kiranamitra.in";

  if (!pub || !priv) return false;
  if (!vapidConfigured) {
    webpush.setVapidDetails(subject, pub, priv);
    vapidConfigured = true;
  }
  return true;
}

export async function sendOrderPushToShop(params: {
  shopId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethod: string;
  reason: "new_order" | "upi_proof";
}): Promise<void> {
  try {
    if (!ensureVapidConfigured()) return;

    const admin = createAdminSupabaseClient();
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("shop_id", params.shopId)
      .eq("is_active", true);

    if (!subs || subs.length === 0) return;

    const title =
      params.reason === "upi_proof"
        ? `UPI Screenshot · ${params.orderNumber}`
        : `New Order · ${params.orderNumber}`;
    const body = `${params.customerName} · ${formatINR(params.totalAmount)} (${params.paymentMethod.toUpperCase()})`;

    const payload = JSON.stringify({
      title,
      body,
      url: "/orders",
      tag: `kirana-order-${params.orderNumber}-${params.reason}`,
    });

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload,
            {
              TTL: 60 * 60, // Retry delivery for up to 1 hour if phone was offline
              urgency: "high",
            }
          );
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          // Auto-cleanup expired or unsubscribed browser endpoints
          if (statusCode === 404 || statusCode === 410) {
            await admin
              .from("push_subscriptions")
              .update({ is_active: false })
              .eq("id", sub.id);
          }
        }
      })
    );
  } catch {
    // Non-fatal: never fail customer order placement if push delivery errors
  }
}
