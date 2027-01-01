import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const ADMIN_NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

/**
 * Checks if an email is allowed when ADMIN_ALLOWED_EMAILS env var is configured.
 * If ADMIN_ALLOWED_EMAILS is unset, falls back cleanly to profiles.is_platform_admin.
 */
export function isAllowedAdminEmail(email: string | undefined | null): boolean {
  const allowRaw = process.env.ADMIN_ALLOWED_EMAILS?.trim();
  if (!allowRaw) return true;
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const allowed = allowRaw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.length === 0 || allowed.includes(normalized);
}

/**
 * Blocks cross-site request forgery (CSRF) on state-changing admin endpoints
 * by verifying Origin/Referer matches the request host.
 */
export function verifySameOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();
  if (!host) return false;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  // Require Origin or Referer on browser state-changing admin requests
  return false;
}

export function adminJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: ADMIN_NO_STORE_HEADERS });
}

export async function requirePlatformAdmin(request: Request) {
  if (!verifySameOrigin(request)) {
    return { error: adminJson({ error: "Cross-origin request blocked" }, 403) };
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`admin-api:${ip}`, 90, 60);
  if (!rl.allowed) {
    return { error: adminJson({ error: "Too many admin requests. Wait a minute." }, 429) };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: adminJson({ error: "Unauthorized" }, 401) };
  }

  const admin = createAdminSupabaseClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("is_platform_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_platform_admin || !isAllowedAdminEmail(user.email)) {
    await admin.from("audit_logs").insert({
      shop_id: null,
      actor_id: user.id,
      action: "admin.unauthorized_access",
      entity_type: "security",
      entity_id: null,
      meta: { ip, path: new URL(request.url).pathname },
    });
    return { error: adminJson({ error: "Forbidden" }, 403) };
  }

  return { user, admin, ip };
}
