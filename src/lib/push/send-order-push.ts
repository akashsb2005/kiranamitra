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

function parseFirebaseAccount(): {
  account: FirebaseServiceAccount | null;
  error: string | null;
} {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) {
    return { account: null, error: "Firebase key missing" };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<FirebaseServiceAccount>;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      return {
        account: null,
        error: "Invalid key JSON (missing project_id/client_email/private_key)",
      };
    }
    return {
      account: {
        project_id: parsed.project_id,
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, "\n"),
      },
      error: null,
    };
  } catch {
    return { account: null, error: "Invalid JSON in FIREBASE_SERVICE_ACCOUNT_JSON" };
  }
}

export function getPushConfigStatus() {
  const fcm = parseFirebaseAccount();
  return {
    vapidConfigured: Boolean(
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
        process.env.VAPID_PRIVATE_KEY?.trim()
    ),
    fcmConfigured: Boolean(fcm.account),
    fcmError: fcm.error,
  };
}

export interface PushDeliveryReport {
  vapidConfigured: boolean;
  fcmConfigured: boolean;
  webSubscriptions: number;
  webSent: number;
  webFailed: number;
  fcmTokens: number;
  fcmSent: number;
  fcmFailed: number;
  lastError: string | null;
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

export async function sendOrderPushToShop(params: {
  shopId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethod: string;
  reason: "new_order" | "upi_proof" | "test";
}): Promise<PushDeliveryReport> {
  const fcmCfg = parseFirebaseAccount();
  const report: PushDeliveryReport = {
    vapidConfigured: Boolean(
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
        process.env.VAPID_PRIVATE_KEY?.trim()
    ),
    fcmConfigured: Boolean(fcmCfg.account),
    webSubscriptions: 0,
    webSent: 0,
    webFailed: 0,
    fcmTokens: 0,
    fcmSent: 0,
    fcmFailed: 0,
    lastError: null,
  };

  const title =
    params.reason === "test"
      ? "KiranaMitra Test Ring!"
      : params.reason === "upi_proof"
      ? `UPI Screenshot · ${params.orderNumber}`
      : `New Order · ${params.orderNumber}`;
  const body =
    params.reason === "test"
      ? "Closed-app notifications are working! Orders will wake & ring your phone."
      : `${params.customerName} · ${formatINR(params.totalAmount)} (${params.paymentMethod.toUpperCase()})`;

  const admin = createAdminSupabaseClient();

  // 1) Native Android/iOS FCM Push (wakes completely swiped-closed APK & screen-off phones!)
  const nativeTask = (async () => {
    try {
      const acct = fcmCfg.account;
      if (!acct) return;

      const { data: tokens, error: tokErr } = await admin
        .from("native_push_tokens")
        .select("id, token")
        .eq("shop_id", params.shopId)
        .eq("is_active", true);

      if (tokErr) {
        report.lastError = tokErr.message;
        return;
      }
      if (!tokens || tokens.length === 0) return;
      report.fcmTokens = tokens.length;

      const auth = await getFcmAccessToken(acct);
      if (!auth) {
        report.lastError = "Firebase OAuth token exchange failed — check FIREBASE_SERVICE_ACCOUNT_JSON.";
        return;
      }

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
                    notification: { title, body },
                    data: { url: "/orders", reason: params.reason },
                    android: {
                      priority: "HIGH",
                      ttl: "3600s",
                      direct_boot_ok: true,
                      notification: {
                        channel_id: "kirana_orders",
                        sound: "default",
                        default_sound: true,
                        default_vibrate_timings: true,
                        default_light_settings: true,
                        notification_priority: "PRIORITY_MAX",
                        visibility: "PUBLIC",
                      },
                    },
                  },
                }),
              }
            );

            if (res.ok) {
              report.fcmSent += 1;
            } else {
              report.fcmFailed += 1;
              const text = await res.text().catch(() => "");
              report.lastError = text.slice(0, 180) || `FCM HTTP ${res.status}`;
              if (
                (res.status === 404 || res.status === 400) &&
                (text.includes("UNREGISTERED") || text.includes("NOT_FOUND"))
              ) {
                await admin
                  .from("native_push_tokens")
                  .update({ is_active: false })
                  .eq("id", row.id);
              }
            }
          } catch (err) {
            report.fcmFailed += 1;
            report.lastError = err instanceof Error ? err.message : "FCM network error";
          }
        })
      );
    } catch (err) {
      report.lastError = err instanceof Error ? err.message : "FCM error";
    }
  })();

  // 2) Web Push VAPID (wakes completely closed Chrome/Edge/PWA & screen-off phones!)
  const webTask = (async () => {
    try {
      if (!ensureVapidConfigured()) return;

      const { data: subs, error: subErr } = await admin
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .eq("shop_id", params.shopId)
        .eq("is_active", true);

      if (subErr) {
        report.lastError = report.lastError || subErr.message;
        return;
      }
      if (!subs || subs.length === 0) return;
      report.webSubscriptions = subs.length;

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
            report.webSent += 1;
          } catch (err: unknown) {
            report.webFailed += 1;
            const statusCode =
              typeof err === "object" && err !== null && "statusCode" in err
                ? Number((err as { statusCode?: number }).statusCode)
                : 0;
            report.lastError =
              report.lastError ||
              (err instanceof Error ? err.message : `Web Push error ${statusCode}`);
            if (statusCode === 404 || statusCode === 410) {
              await admin
                .from("push_subscriptions")
                .update({ is_active: false })
                .eq("id", sub.id);
            }
          }
        })
      );
    } catch (err) {
      report.lastError = report.lastError || (err instanceof Error ? err.message : "Web Push error");
    }
  })();

  await Promise.allSettled([nativeTask, webTask]);
  return report;
}

/**
 * Sends high-priority security alert push notifications (both FCM Android APK
 * & Web Push VAPID) to all Platform Admin accounts whenever someone attempts
 * to sign in to /admin. Never throws — logs best-effort.
 */
export async function sendAdminSecurityPush(params: {
  title: string;
  body: string;
  targetUserId?: string;
}): Promise<void> {
  try {
    const admin = createAdminSupabaseClient();
    let adminIds: string[] = [];

    if (params.targetUserId) {
      adminIds = [params.targetUserId];
    } else {
      const { data: admins } = await admin
        .from("profiles")
        .select("id")
        .eq("is_platform_admin", true);
      adminIds = (admins ?? []).map((a) => a.id as string);
    }
    if (adminIds.length === 0) return;

    const fcmCfg = parseFirebaseAccount();
    const nativeTask = (async () => {
      const acct = fcmCfg.account;
      if (!acct) return;
      const { data: tokens } = await admin
        .from("native_push_tokens")
        .select("id, token")
        .in("user_id", adminIds)
        .eq("is_active", true);
      if (!tokens || tokens.length === 0) return;

      const auth = await getFcmAccessToken(acct);
      if (!auth) return;

      await Promise.allSettled(
        tokens.map((row) =>
          fetch(`https://fcm.googleapis.com/v1/projects/${auth.projectId}/messages:send`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${auth.accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              message: {
                token: row.token,
                notification: { title: params.title, body: params.body },
                data: { url: "/admin", reason: "admin_security" },
                android: {
                  priority: "HIGH",
                  ttl: "300s",
                  direct_boot_ok: true,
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
          })
        )
      );
    })();

    const webTask = (async () => {
      if (!ensureVapidConfigured()) return;
      const { data: subs } = await admin
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .in("user_id", adminIds)
        .eq("is_active", true);
      if (!subs || subs.length === 0) return;

      const payload = JSON.stringify({
        title: params.title,
        body: params.body,
        url: "/admin",
        tag: `admin-security-${Date.now()}`,
      });

      await Promise.allSettled(
        subs.map((sub) =>
          webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload,
            { TTL: 300, urgency: "high" }
          )
        )
      );
    })();

    await Promise.allSettled([nativeTask, webTask]);
  } catch {
    // Best-effort security push
  }
}
