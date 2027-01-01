import { z } from "zod";
import { adminJson, requirePlatformAdmin } from "@/lib/auth/admin-guard";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const decideSchema = z.object({
  action: z.enum(["approve", "deny"]),
  trust_device: z.boolean().optional().default(false),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePlatformAdmin(request);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return adminJson({ error: "Invalid request ID" }, 400);
  }

  const body = await request.json().catch(() => ({}));
  const parsed = decideSchema.safeParse(body);
  if (!parsed.success) {
    return adminJson({ error: "Invalid decision" }, 400);
  }

  const admin = auth.admin;
  const { data: reqRow } = await admin
    .from("admin_login_requests")
    .select("id, status, expires_at, ip, device_label")
    .eq("id", id)
    .maybeSingle();

  if (!reqRow) {
    return adminJson({ error: "Login request not found" }, 404);
  }
  if (reqRow.status !== "pending") {
    return adminJson({ error: `Request is already ${reqRow.status}.` }, 409);
  }
  if (new Date(reqRow.expires_at).getTime() <= Date.now()) {
    await admin
      .from("admin_login_requests")
      .update({ status: "expired", resolved_at: new Date().toISOString() })
      .eq("id", id);
    return adminJson({ error: "Request expired." }, 410);
  }

  const newStatus = parsed.data.action === "approve" ? "approved" : "denied";
  const resolvedAt = new Date().toISOString();

  await admin
    .from("admin_login_requests")
    .update({
      status: newStatus,
      trust_device: parsed.data.action === "approve" ? parsed.data.trust_device : false,
      approved_by: auth.user.id,
      resolved_at: resolvedAt,
    })
    .eq("id", id);

  await admin.from("audit_logs").insert({
    shop_id: null,
    actor_id: auth.user.id,
    action:
      parsed.data.action === "approve"
        ? "admin.login_request_approved"
        : "admin.login_request_denied",
    entity_type: "security",
    entity_id: id,
    meta: {
      ip: reqRow.ip,
      device: reqRow.device_label,
      trust_device: parsed.data.action === "approve" ? parsed.data.trust_device : false,
      approver_ip: auth.ip,
    },
  });

  return adminJson({ ok: true, status: newStatus, resolved_at: resolvedAt });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePlatformAdmin(request);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return adminJson({ error: "Invalid device ID" }, 400);
  }

  await auth.admin
    .from("admin_trusted_devices")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id);

  await auth.admin.from("audit_logs").insert({
    shop_id: null,
    actor_id: auth.user.id,
    action: "admin.trusted_device_revoked",
    entity_type: "security",
    entity_id: id,
    meta: { ip: auth.ip },
  });

  return adminJson({ ok: true });
}
