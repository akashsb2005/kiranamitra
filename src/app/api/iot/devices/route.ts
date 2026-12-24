import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createIotDeviceSchema } from "@/lib/validation/phase2-to-5";
import { generateDeviceSecret, hashDeviceSecret } from "@/lib/iot/auth";
import { computeShopWritability } from "@/lib/utils";
import type { Shop } from "@/types/database";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { shop_id, ...rest } = body as { shop_id?: string };
    const parsed = createIotDeviceSchema.safeParse(rest);
    if (!shop_id || !parsed.success) {
      return NextResponse.json(
        { error: parsed.success ? "shop_id required" : parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: membership } = await supabase
      .from("shop_members")
      .select("role, shop:shops(*)")
      .eq("shop_id", shop_id)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (!membership || membership.role !== "owner" || !membership.shop) {
      return NextResponse.json({ error: "Owner access required" }, { status: 403 });
    }

    const shop = (Array.isArray(membership.shop) ? membership.shop[0] : membership.shop) as Shop;
    if (!computeShopWritability(shop).isWritable) {
      return NextResponse.json({ error: "Subscription is read-only" }, { status: 402 });
    }

    const plainSecret = generateDeviceSecret();
    const secretHash = hashDeviceSecret(plainSecret);
    const mqttUsername = `dev_${parsed.data.device_code.toLowerCase()}`;

    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("iot_devices")
      .insert({
        shop_id,
        product_id: parsed.data.product_id || null,
        device_code: parsed.data.device_code,
        label: parsed.data.label,
        mqtt_username: mqttUsername,
        device_secret_hash: secretHash,
        tare_weight_kg: parsed.data.tare_weight_kg,
        max_capacity_kg: parsed.data.max_capacity_kg ?? null,
        low_weight_threshold_kg: parsed.data.low_weight_threshold_kg,
        calibration_factor: parsed.data.calibration_factor,
      })
      .select(
        "id, shop_id, product_id, device_code, label, mqtt_username, tare_weight_kg, max_capacity_kg, low_weight_threshold_kg, calibration_factor, last_weight_kg, last_seen_at, is_low_stock, is_active, created_at, updated_at"
      )
      .single();

    if (error) {
      return NextResponse.json(
        {
          error: error.message.includes("duplicate key")
            ? "That device code is already registered."
            : error.message,
        },
        { status: 400 }
      );
    }

    // Return plaintext token ONCE so the owner can flash/configure the ESP32
    return NextResponse.json({
      ok: true,
      device: data,
      device_secret_once: plainSecret,
      mqtt_topic: `shops/${shop_id}/bins/${parsed.data.device_code}/telemetry`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

