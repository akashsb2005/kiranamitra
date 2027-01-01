import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { adminJson, verifySameOrigin } from "@/lib/auth/admin-guard";
import { hashToken, safeEqualHex } from "@/lib/auth/admin-device";

const statusSchema = z.object({
  request_id: z.string().uuid(),
  request_token: z.string().min(20).max(200),
});

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return adminJson({ error: "Cross-origin request blocked" }, 403);
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`admin-login-status:${ip}`, 120, 60);
  if (!rl.allowed) {
    return adminJson({ error: "Too many checks" }, 429);
  }

  const body = await request.json().catch(() => ({}));
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return adminJson({ status: "invalid" }, 400);
  }

  const admin = createAdminSupabaseClient();
  const { data: row } = await admin
    .from("admin_login_requests")
    .select("id, status, request_token_hash, expires_at")
    .eq("id", parsed.data.request_id)
    .maybeSingle();

  if (!row || !safeEqualHex(hashToken(parsed.data.request_token), row.request_token_hash)) {
    return adminJson({ status: "invalid" }, 403);
  }

  if (row.status === "pending" && new Date(row.expires_at).getTime() <= Date.now()) {
    await admin
      .from("admin_login_requests")
      .update({ status: "expired", resolved_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", "pending");
    return adminJson({ status: "expired" });
  }

  return adminJson({ status: row.status });
}
