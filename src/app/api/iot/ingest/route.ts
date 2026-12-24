import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { iotIngestSchema } from "@/lib/validation/phase2-to-5";
import { verifyBrokerHmac, verifyDeviceSecret } from "@/lib/iot/auth";
import { checkRateLimit } from "@/lib/rate-limit";

/**
 * Authenticated IoT bin telemetry ingest.
 * Accepts EITHER:
 *  - Per-device Bearer token (`Authorization: Bearer km_...`) verified against SHA-256 hash
 *  - Trusted MQTT bridge HMAC (`x-iot-signature` signed with IOT_INGEST_HMAC_SECRET)
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const json = JSON.parse(rawBody);
    const parsed = iotIngestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid telemetry payload" },
        { status: 400 }
      );
    }

    // Limit 60 readings/minute per device to prevent spam
    const rl = await checkRateLimit(`iot:${parsed.data.device_code}`, 60, 60);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    }

    const admin = createAdminSupabaseClient();
    const { data: device } = await admin
      .from("iot_devices")
      .select("id, device_secret_hash, is_active")
      .eq("device_code", parsed.data.device_code)
      .maybeSingle();

    if (!device || !device.is_active) {
      return NextResponse.json({ error: "Unknown or inactive device" }, { status: 401 });
    }

    const authHeader = request.headers.get("authorization");
    const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const hmacSig = request.headers.get("x-iot-signature");
    const hmacSecret = process.env.IOT_INGEST_HMAC_SECRET ?? "";

    const tokenValid = verifyDeviceSecret(bearer, device.device_secret_hash);
    const hmacValid = hmacSecret ? verifyBrokerHmac(rawBody, hmacSig, hmacSecret) : false;

    if (!tokenValid && !hmacValid) {
      return NextResponse.json({ error: "Unauthorized device" }, { status: 401 });
    }

    const { data, error } = await admin.rpc("ingest_iot_weight", {
      p_device_code: parsed.data.device_code,
      p_gross_weight_kg: parsed.data.gross_weight_kg,
      p_rssi: parsed.data.rssi ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, reading: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Ingest failed" },
      { status: 500 }
    );
  }
}

