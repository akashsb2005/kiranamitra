import { z } from "zod";
import { adminJson, requirePlatformAdmin } from "@/lib/auth/admin-guard";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const reviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
  admin_note: z.string().trim().max(300).optional(),
  activate_days: z.coerce.number().int().min(1).max(366).default(30),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePlatformAdmin(request);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return adminJson({ error: "Invalid renewal proof ID" }, 400);
  }

  const body = await request.json().catch(() => ({}));
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return adminJson(
      { error: parsed.error.issues[0]?.message || "Invalid action" },
      400
    );
  }

  const admin = auth.admin;
  const user = auth.user;

  const { data: proof } = await admin
    .from("subscription_payment_proofs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!proof) {
    return adminJson({ error: "Renewal screenshot not found" }, 404);
  }

  const reviewedAt = new Date().toISOString();
  const newStatus = parsed.data.action === "approve" ? "approved" : "rejected";

  const { error: updProofErr } = await admin
    .from("subscription_payment_proofs")
    .update({
      status: newStatus,
      admin_note: parsed.data.admin_note || null,
      reviewed_by: user.id,
      reviewed_at: reviewedAt,
    })
    .eq("id", id);

  if (updProofErr) {
    return adminJson({ error: updProofErr.message }, 400);
  }

  let updatedShop = null;
  if (parsed.data.action === "approve") {
    const { data: shopRow } = await admin
      .from("shops")
      .select("current_period_end")
      .eq("id", proof.shop_id)
      .maybeSingle();

    const baseMs = Math.max(
      Date.now(),
      shopRow?.current_period_end ? new Date(shopRow.current_period_end).getTime() : 0
    );
    const periodEnd = new Date(baseMs + parsed.data.activate_days * 24 * 60 * 60 * 1000);

    const { data: sh, error: shopErr } = await admin
      .from("shops")
      .update({
        subscription_status: "active",
        is_active: true,
        accept_public_orders: true,
        current_period_end: periodEnd.toISOString(),
      })
      .eq("id", proof.shop_id)
      .select("*")
      .single();

    if (shopErr) {
      return adminJson({ error: shopErr.message }, 400);
    }
    updatedShop = sh;
  }

  await admin.from("audit_logs").insert({
    shop_id: proof.shop_id,
    actor_id: user.id,
    action:
      parsed.data.action === "approve"
        ? "admin.renewal_approved"
        : "admin.renewal_rejected",
    entity_type: "subscription_payment_proof",
    entity_id: id,
    meta: {
      amount_inr: proof.amount_inr,
      activate_days: parsed.data.action === "approve" ? parsed.data.activate_days : null,
      admin_note: parsed.data.admin_note || null,
      ip: auth.ip,
    },
  });

  return adminJson({
    ok: true,
    status: newStatus,
    reviewed_at: reviewedAt,
    shop: updatedShop,
  });
}
