import crypto from "node:crypto";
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

interface FirebaseServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

let cachedFcmToken: { token: string; expMs: number; projectId: string } | null = null;

function parseFirebaseAccount(): FirebaseServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FirebaseServiceAccount>;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null;
    return {
      project_id: parsed.project_id,
      client_email: parsed.client_email,
      private_key: parsed.private_key.replace(/\\n/g, "\n"),
    };
  } catch {
    return null;
  }
}

async function getFcmAccessToken(
  acct: FirebaseServiceAccount
): Promise<{ accessToken: string; projectId: string } | null> {
  if (
    cachedFcmToken &&
    cachedFcmToken.projectId === acct.project_id &&
    cachedFcmToken.expMs > Date.now() + 60_000
  ) {
    return { accessToken: cachedFcmToken.token, projectId: acct.project_id };
  }

  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claims = Buffer.from(
    JSON.stringify({
      iss: acct.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  ).toString("base64url");

  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(acct.private_key, "base64url");
  const assertion = `${header}.${claims}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;

  cachedFcmToken = {
    token: data.access_token,
    expMs: Date.now() + (data.expires_in ?? 3500) * 1000,
    projectId: acct.project_id,
  };
  return { accessToken: data.access_token, projectId: acct.project_id };
}

async function sendNativeFcmPush(params: {
  shopId: string;
  title: string;
  body: string;
  url: string;
  reason: "new_order" | "upi_proof";
}): Promise<void> {
  const acct = parseFirebaseAccount();
  if (!acct) return;

  const admin = createAdminSupabaseClient();
  const { data: tokens } = await admin
    .from("native_push_tokens")
    .select("id, token")
    .eq("shop_id", params.shopId)
    .eq("is_active", true);

  if (!tokens || tokens.length === 0) return;

  const auth = await getFcmAccessToken(acct);
  if (!auth) return;

  await Promise.allSettled(
    tokens.map(async (row) => {
      try {
        const res = await fetch(
          `https://fcm.googleapis.com/v1/projects/${auth.projectId}/messages:send`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${auth.accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              message: {
                token: row.token,
                notification: {
                  title: params.title,
                  body: params.body,
                },
                data: {
                  url: params.url,
                  reason: params.reason,
                },
                android: {
                  priority: "HIGH",
                  ttl: "3600s",
                  notification: {
                    channel_id: "kirana_orders",
                    sound: "default",
                    default_sound: true,
                    default_vibrate_timings: true,
                    notification_priority: "PRIORITY_MAX",
                    visibility: "PUBLIC",
                  },
                },
              },
            }),
          }
        );

        if (!res.ok && (res.status === 404 || res.status === 400)) {
          const text = await res.text().catch(() => "");
          if (text.includes("UNREGISTERED") || text.includes("NOT_FOUND")) {
            await admin
              .from("native_push_tokens")
              .update({ is_active: false })
              .eq("id", row.id);
          }
        }
      } catch {
        // Ignore single-device delivery error
      }
    })
  );
}

export async function sendOrderPushToShop(params: {
  shopId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethod: string;
  reason: "new_order" | "upi_proof";
}): Promise<void> {
  const title =
    params.reason === "upi_proof"
      ? `UPI Screenshot · ${params.orderNumber}`
      : `New Order · ${params.orderNumber}`;
  const body = `${params.customerName} · ${formatINR(params.totalAmount)} (${params.paymentMethod.toUpperCase()})`;

  // 1) Native Android/iOS FCM Push (wakes completely swiped-closed APK!)
  const nativeTask = sendNativeFcmPush({
    shopId: params.shopId,
    title,
    body,
    url: "/orders",
    reason: params.reason,
  });

  // 2) Web Push VAPID (wakes completely closed Chrome/Edge/PWA!)
  const webTask = (async () => {
    try {
      if (!ensureVapidConfigured()) return;
      const admin = createAdminSupabaseClient();
      const { data: subs } = await admin
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .eq("shop_id", params.shopId)
        .eq("is_active", true);

      if (!subs || subs.length === 0) return;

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
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payload,
              { TTL: 60 * 60, urgency: "high" }
            );
          } catch (err: unknown) {
            const statusCode =
              typeof err === "object" && err !== null && "statusCode" in err
                ? Number((err as { statusCode?: number }).statusCode)
                : 0;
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
      // Non-fatal
    }
  })();

  await Promise.allSettled([nativeTask, webTask]);
}
