import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  adminJson,
  isAllowedAdminEmail,
  verifySameOrigin,
} from "@/lib/auth/admin-guard";
import {
  ADMIN_DEVICE_COOKIE,
  buildDeviceCookieOptions,
  generateSecureToken,
  hashToken,
  parseDeviceLabel,
  readCookieFromHeader,
  safeEqualHex,
} from "@/lib/auth/admin-device";
import { sendAdminSecurityPush } from "@/lib/push/send-order-push";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(254),
  password: z.string().min(1, "Enter your password").max(256),
  request_id: z.string().uuid().optional(),
  request_token: z.string().min(20).max(200).optional(),
});

const APPROVAL_TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return adminJson({ error: "Cross-origin request blocked" }, 403);
  }

  const ip = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "";
  const deviceLabel = parseDeviceLabel(userAgent);

  const ipLimit = await checkRateLimit(`admin-login-ip:${ip}`, 10, 900);
  if (!ipLimit.allowed) {
    return adminJson(
      { error: "Too many login attempts. Please wait 15 minutes and try again." },
      429
    );
  }

  const body = await request.json().catch(() => ({}));
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return adminJson({ error: "Invalid admin credentials." }, 400);
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const isCompletingApproved = Boolean(parsed.data.request_id && parsed.data.request_token);

  if (!isCompletingApproved) {
    const emailLimit = await checkRateLimit(`admin-login-email:${normalizedEmail}`, 6, 900);
    if (!emailLimit.allowed) {
      return adminJson(
        { error: "Too many failed attempts for this account. Wait 15 minutes." },
        429
      );
    }
  }

  const admin = createAdminSupabaseClient();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    await admin.from("audit_logs").insert({
      shop_id: null,
      actor_id: null,
      action: "admin.login_failed",
      entity_type: "security",
      entity_id: null,
      meta: { ip, email: normalizedEmail, device: deviceLabel },
    });
    // Notify admin immediately about failed login attempt (best-effort)
    sendAdminSecurityPush({
      title: "⚠️ Blocked Admin Login Attempt",
      body: `Wrong password for ${normalizedEmail} from ${deviceLabel} (${ip})`,
    }).catch(() => {});
    return adminJson({ error: "Invalid admin credentials." }, 401);
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("is_platform_admin")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile?.is_platform_admin || !isAllowedAdminEmail(data.user.email)) {
    await supabase.auth.signOut({ scope: "local" });
    await admin.from("audit_logs").insert({
      shop_id: null,
      actor_id: data.user.id,
      action: "admin.login_denied",
      entity_type: "security",
      entity_id: null,
      meta: { ip, email: normalizedEmail, device: deviceLabel },
    });
    sendAdminSecurityPush({
      title: "🚨 Unauthorized Admin Login Blocked",
      body: `${normalizedEmail} tried to enter /admin from ${deviceLabel} (${ip})`,
    }).catch(() => {});
    return adminJson({ error: "Invalid admin credentials." }, 403);
  }

  // Case A: Completing login AFTER Primary Admin explicitly approved the request
  if (parsed.data.request_id && parsed.data.request_token) {
    const { data: reqRow } = await admin
      .from("admin_login_requests")
      .select("*")
      .eq("id", parsed.data.request_id)
      .eq("user_id", data.user.id)
      .maybeSingle();

    const providedHash = hashToken(parsed.data.request_token);
    const expired = !reqRow || new Date(reqRow.expires_at).getTime() <= Date.now();
    const valid =
      reqRow &&
      !expired &&
      reqRow.status === "approved" &&
      safeEqualHex(providedHash, reqRow.request_token_hash);

    if (!valid || !reqRow) {
      await supabase.auth.signOut({ scope: "local" });
      return adminJson(
        { error: "Login approval expired or invalid. Please request approval again." },
        403
      );
    }

    // Consume atomically (single-use — prevents replay attacks)
    await admin
      .from("admin_login_requests")
      .update({ status: "consumed", resolved_at: new Date().toISOString() })
      .eq("id", reqRow.id)
      .eq("status", "approved");

    await admin.from("audit_logs").insert({
      shop_id: null,
      actor_id: data.user.id,
      action: "admin.login_approved_entered",
      entity_type: "security",
      entity_id: reqRow.id,
      meta: { ip, device: deviceLabel, trusted: Boolean(reqRow.trust_device) },
    });

    const response = adminJson({ ok: true });
    if (reqRow.trust_device) {
      const deviceToken = generateSecureToken();
      await admin.from("admin_trusted_devices").insert({
        user_id: data.user.id,
        device_hash: hashToken(deviceToken),
        label: deviceLabel,
        ip,
      });
      response.cookies.set(ADMIN_DEVICE_COOKIE, deviceToken, buildDeviceCookieOptions());
    }
    return response;
  }

  // Case B: Check trusted device gate (gracefully handles if migration 0023 isn't run yet)
  const { data: trustedRows, error: trustedErr } = await admin
    .from("admin_trusted_devices")
    .select("id, device_hash")
    .eq("user_id", data.user.id);

  if (!trustedErr) {
    const cookieToken = readCookieFromHeader(
      request.headers.get("cookie"),
      ADMIN_DEVICE_COOKIE
    );
    const matched =
      cookieToken && trustedRows
        ? trustedRows.find((r) => safeEqualHex(hashToken(cookieToken), r.device_hash))
        : null;

    // Bootstrap first device automatically ONLY when ZERO trusted devices exist yet
    if (!trustedRows || trustedRows.length === 0) {
      const newDeviceToken = generateSecureToken();
      await admin.from("admin_trusted_devices").insert({
        user_id: data.user.id,
        device_hash: hashToken(newDeviceToken),
        label: `${deviceLabel} (Primary)`,
        ip,
      });
      await admin.from("audit_logs").insert({
        shop_id: null,
        actor_id: data.user.id,
        action: "admin.primary_device_registered",
        entity_type: "security",
        entity_id: null,
        meta: { ip, device: deviceLabel },
      });
      const response = adminJson({ ok: true, bootstrap: true });
      response.cookies.set(ADMIN_DEVICE_COOKIE, newDeviceToken, buildDeviceCookieOptions());
      return response;
    }

    // Known trusted device -> update last_used_at & allow directly
    if (matched) {
      await admin
        .from("admin_trusted_devices")
        .update({ last_used_at: new Date().toISOString(), ip })
        .eq("id", matched.id);
      await admin.from("audit_logs").insert({
        shop_id: null,
        actor_id: data.user.id,
        action: "admin.login_success",
        entity_type: "security",
        entity_id: null,
        meta: { ip, device: deviceLabel },
      });
      return adminJson({ ok: true });
    }

    // UNKNOWN / NEW DEVICE (even with correct password!) -> BLOCK & REQUIRE ADMIN APPROVAL!
    await supabase.auth.signOut({ scope: "local" });

    const requestToken = generateSecureToken();
    const expiresAt = new Date(Date.now() + APPROVAL_TTL_MS).toISOString();

    const { data: createdReq, error: reqErr } = await admin
      .from("admin_login_requests")
      .insert({
        user_id: data.user.id,
        email: normalizedEmail,
        request_token_hash: hashToken(requestToken),
        ip,
        user_agent: userAgent.slice(0, 300),
        device_label: deviceLabel,
        status: "pending",
        expires_at: expiresAt,
      })
      .select("id, expires_at")
      .single();

    if (reqErr || !createdReq) {
      return adminJson({ error: "Could not create approval request." }, 500);
    }

    await admin.from("audit_logs").insert({
      shop_id: null,
      actor_id: data.user.id,
      action: "admin.login_approval_requested",
      entity_type: "security",
      entity_id: createdReq.id,
      meta: { ip, device: deviceLabel },
    });

    // Wake up & ring Admin's phone IMMEDIATELY with closed-app security notification!
    sendAdminSecurityPush({
      title: "🚨 Admin Login Approval Needed!",
      body: `Someone entered your admin password from ${deviceLabel} (${ip}). Open /admin to Approve or Deny.`,
      targetUserId: data.user.id,
    }).catch(() => {});

    return adminJson(
      {
        ok: false,
        status: "approval_required",
        request_id: createdReq.id,
        request_token: requestToken,
        device_label: deviceLabel,
        expires_at: createdReq.expires_at,
      },
      202
    );
  }

  // Fallback only if migration 0023 has not been executed yet
  await admin.from("audit_logs").insert({
    shop_id: null,
    actor_id: data.user.id,
    action: "admin.login_success",
    entity_type: "security",
    entity_id: null,
    meta: { ip, device: deviceLabel, approval_table_ready: false },
  });
  return adminJson({ ok: true });
}
