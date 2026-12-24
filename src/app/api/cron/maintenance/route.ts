import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Scheduled maintenance route invoked daily by Vercel Cron.
 * Protected via CRON_SECRET bearer header.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminSupabaseClient();

  // 1. Prune IoT telemetry older than 60 days
  const { data: deletedReadings } = await admin.rpc("cleanup_old_iot_readings", {
    p_keep_days: 60,
  });

  // 2. Raise expiring_soon alerts for batches expiring in <= 7 days
  const in7Days = new Date();
  in7Days.setDate(in7Days.getDate() + 7);
  const { data: soonBatches } = await admin
    .from("stock_batches")
    .select("id, shop_id, expiry_date, qty_remaining, product:products(name)")
    .gt("qty_remaining", 0)
    .not("expiry_date", "is", null)
    .lte("expiry_date", in7Days.toISOString().slice(0, 10))
    .limit(200);

  let alertsCreated = 0;
  for (const batch of soonBatches ?? []) {
    const { data: existing } = await admin
      .from("alerts")
      .select("id")
      .eq("shop_id", batch.shop_id)
      .eq("alert_type", "expiring_soon")
      .eq("ref_id", batch.id)
      .is("resolved_at", null)
      .maybeSingle();

    if (!existing) {
      const prodName = Array.isArray(batch.product)
        ? batch.product[0]?.name
        : (batch.product as { name?: string } | null)?.name;
      await admin.from("alerts").insert({
        shop_id: batch.shop_id,
        alert_type: "expiring_soon",
        severity: "warning",
        title_key: "alerts.expiringSoon",
        payload: {
          product_name: prodName ?? "Item",
          expiry_date: batch.expiry_date,
        },
        ref_type: "stock_batch",
        ref_id: batch.id,
      });
      alertsCreated += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    deleted_iot_readings: deletedReadings ?? 0,
    expiring_alerts_created: alertsCreated,
  });
}

