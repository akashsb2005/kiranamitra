import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { SubscriptionStatus } from "@/types/database";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_platform_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_platform_admin) {
    return NextResponse.json({ error: "Platform admin only" }, { status: 403 });
  }

  const body = (await request.json()) as {
    subscription_status?: SubscriptionStatus;
    extend_trial_days?: number;
    extend_trial_minutes?: number;
    activate_days?: number;
    is_active?: boolean;
    accept_public_orders?: boolean;
  };

  const admin = createAdminSupabaseClient();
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
  if (body.extend_trial_days && body.extend_trial_days > 0 && body.extend_trial_days <= 90) {
    const newEnd = new Date();
    newEnd.setDate(newEnd.getDate() + body.extend_trial_days);
    update.trial_ends_at = newEnd.toISOString();
    update.subscription_status = "trialing";
    update.is_active = true;
    update.accept_public_orders = true;
  }
  if (
    body.extend_trial_minutes &&
    body.extend_trial_minutes > 0 &&
    body.extend_trial_minutes <= 1440
  ) {
    const newEnd = new Date(Date.now() + body.extend_trial_minutes * 60 * 1000);
    update.trial_ends_at = newEnd.toISOString();
    update.subscription_status = "trialing";
    update.is_active = true;
    update.accept_public_orders = true;
  }
  if (body.activate_days && body.activate_days > 0 && body.activate_days <= 366) {
    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + body.activate_days);
    update.current_period_end = periodEnd.toISOString();
    update.subscription_status = "active";
    update.is_active = true;
    update.accept_public_orders = true;
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "No updates provided" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("shops")
    .update(update)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await admin.from("audit_logs").insert({
    shop_id: id,
    actor_id: user.id,
    action: "admin.shop_updated",
    entity_type: "shop",
    entity_id: id,
    meta: update,
  });

  return NextResponse.json({ ok: true, shop: data });
}
