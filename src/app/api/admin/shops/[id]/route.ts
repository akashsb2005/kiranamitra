import { z } from "zod";
import { adminJson, requirePlatformAdmin } from "@/lib/auth/admin-guard";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const patchShopSchema = z
  .object({
    subscription_status: z
      .enum(["trialing", "active", "past_due", "halted", "cancelled", "expired"])
      .optional(),
    extend_trial_days: z.coerce.number().int().min(1).max(90).optional(),
    extend_trial_minutes: z.coerce.number().int().min(1).max(1440).optional(),
    activate_days: z.coerce.number().int().min(1).max(366).optional(),
    is_active: z.boolean().optional(),
    accept_public_orders: z.boolean().optional(),
  })
  .strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePlatformAdmin(request);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return adminJson({ error: "Invalid shop ID" }, 400);
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = patchShopSchema.safeParse(rawBody);
  if (!parsed.success) {
    return adminJson(
      { error: parsed.error.issues[0]?.message || "Invalid update payload" },
      400
    );
  }

  const body = parsed.data;
  const update: Record<string, unknown> = {};

  if (body.subscription_status) {
    update.subscription_status = body.subscription_status;
    if (body.subscription_status === "active") {
      update.is_active = true;
      update.accept_public_orders = true;
    }
  }
  if (typeof body.is_active === "boolean") {
    update.is_active = body.is_active;
  }
  if (typeof body.accept_public_orders === "boolean") {
    update.accept_public_orders = body.accept_public_orders;
  }
  if (body.extend_trial_days) {
    const newEnd = new Date();
    newEnd.setDate(newEnd.getDate() + body.extend_trial_days);
    update.trial_ends_at = newEnd.toISOString();
    update.subscription_status = "trialing";
    update.is_active = true;
    update.accept_public_orders = true;
  }
  if (body.extend_trial_minutes) {
    const newEnd = new Date(Date.now() + body.extend_trial_minutes * 60 * 1000);
    update.trial_ends_at = newEnd.toISOString();
    update.subscription_status = "trialing";
    update.is_active = true;
    update.accept_public_orders = true;
  }
  if (body.activate_days) {
    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + body.activate_days);
    update.current_period_end = periodEnd.toISOString();
    update.subscription_status = "active";
    update.is_active = true;
    update.accept_public_orders = true;
  }

  if (Object.keys(update).length === 0) {
    return adminJson({ error: "No updates provided" }, 400);
  }

  const { data, error } = await auth.admin
    .from("shops")
    .update(update)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return adminJson({ error: error.message }, 400);
  }

  await auth.admin.from("audit_logs").insert({
    shop_id: id,
    actor_id: auth.user.id,
    action: "admin.shop_updated",
    entity_type: "shop",
    entity_id: id,
    meta: { ...update, ip: auth.ip },
  });

  return adminJson({ ok: true, shop: data });
}
