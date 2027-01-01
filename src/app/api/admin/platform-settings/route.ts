import { z } from "zod";
import { getPlatformPaymentSettings } from "@/lib/platform-settings";
import { adminJson, requirePlatformAdmin } from "@/lib/auth/admin-guard";

const PLATFORM_BUCKET = "platform-assets";
const MAX_QR_BYTES = 1024 * 1024; // 1 MB
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const updateSchema = z.object({
  upi_id: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, ""))
    .refine(
      (v) => v === "" || /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(v),
      "Enter a valid UPI ID (e.g. bagojiakash75@oksbi)"
    ),
  upi_payee_name: z.string().trim().min(1, "Enter payee name").max(80),
  whatsapp_phone: z.string().trim().max(20).optional().default(""),
  price_inr: z.coerce.number().finite().positive("Price must be > 0").max(100000),
  remove_qr: z.boolean().optional(),
});

function extractBucketObjectPath(publicUrl: string | null | undefined): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${PLATFORM_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length).split("?")[0]);
}

export async function GET(request: Request) {
  const auth = await requirePlatformAdmin(request);
  if ("error" in auth) return auth.error;

  const settings = await getPlatformPaymentSettings();
  return adminJson({ ok: true, settings });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin(request);
  if ("error" in auth) return auth.error;

  try {
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return adminJson(
        { error: parsed.error.issues[0]?.message || "Invalid payment settings" },
        400
      );
    }

    const admin = auth.admin;
    const { data: existing } = await admin
      .from("platform_settings")
      .select("qr_image_url")
      .eq("id", "default")
      .maybeSingle();

    const updatePayload: Record<string, unknown> = {
      id: "default",
      upi_id: parsed.data.upi_id || null,
      upi_payee_name: parsed.data.upi_payee_name,
      whatsapp_phone: parsed.data.whatsapp_phone || null,
      price_inr: parsed.data.price_inr,
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    };

    if (parsed.data.remove_qr) {
      updatePayload.qr_image_url = null;
      const oldPath = extractBucketObjectPath(existing?.qr_image_url);
      if (oldPath) {
        await admin.storage.from(PLATFORM_BUCKET).remove([oldPath]);
      }
    }

    const { data, error } = await admin
      .from("platform_settings")
      .upsert(updatePayload, { onConflict: "id" })
      .select("upi_id, upi_payee_name, whatsapp_phone, qr_image_url, price_inr, updated_at")
      .single();

    if (error) {
      return adminJson(
        {
          error: error.message.includes("platform_settings")
            ? "Run migration 0012_platform_settings.sql in Supabase SQL Editor first."
            : error.message,
        },
        400
      );
    }

    await admin.from("audit_logs").insert({
      shop_id: null,
      actor_id: auth.user.id,
      action: "admin.platform_payment_updated",
      entity_type: "platform_settings",
      entity_id: null,
      meta: {
        upi_id: data.upi_id,
        upi_payee_name: data.upi_payee_name,
        price_inr: data.price_inr,
        removed_qr: Boolean(parsed.data.remove_qr),
        ip: auth.ip,
      },
    });

    return adminJson({
      ok: true,
      settings: {
        upi_id: data.upi_id ?? "",
        upi_payee_name: data.upi_payee_name ?? "KiranaMitra",
        whatsapp_phone: data.whatsapp_phone ?? "",
        qr_image_url: data.qr_image_url ?? null,
        price_inr: Number(data.price_inr) || 199,
        updated_at: data.updated_at ?? null,
      },
    });
  } catch (err) {
    return adminJson(
      { error: err instanceof Error ? err.message : "Failed to save payment settings" },
      500
    );
  }
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin(request);
  if ("error" in auth) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return adminJson({ error: "Select a QR image file first." }, 400);
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return adminJson(
        { error: "Upload a PNG, JPG, or WebP image of your official UPI QR." },
        400
      );
    }

    if (file.size > MAX_QR_BYTES) {
      return adminJson({ error: "QR image must be under 1 MB." }, 400);
    }

    const admin = auth.admin;

    await admin.storage.createBucket(PLATFORM_BUCKET, {
      public: true,
      fileSizeLimit: MAX_QR_BYTES,
      allowedMimeTypes: Object.keys(ALLOWED_TYPES),
    });

    const { data: existing } = await admin
      .from("platform_settings")
      .select("qr_image_url, upi_id, upi_payee_name, whatsapp_phone, price_inr")
      .eq("id", "default")
      .maybeSingle();

    const buffer = Buffer.from(await file.arrayBuffer());
    const filePath = `upi-qr-${Date.now()}.${ext}`;
    const { error: uploadError } = await admin.storage
      .from(PLATFORM_BUCKET)
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
        cacheControl: "3600",
      });

    if (uploadError) {
      return adminJson({ error: uploadError.message }, 400);
    }

    const {
      data: { publicUrl },
    } = admin.storage.from(PLATFORM_BUCKET).getPublicUrl(filePath);

    const { data, error: saveError } = await admin
      .from("platform_settings")
      .upsert(
        {
          id: "default",
          upi_id: existing?.upi_id ?? null,
          upi_payee_name: existing?.upi_payee_name ?? "KiranaMitra",
          whatsapp_phone: existing?.whatsapp_phone ?? null,
          price_inr: existing?.price_inr ?? 199,
          qr_image_url: publicUrl,
          updated_by: auth.user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select("upi_id, upi_payee_name, whatsapp_phone, qr_image_url, price_inr, updated_at")
      .single();

    if (saveError) {
      await admin.storage.from(PLATFORM_BUCKET).remove([filePath]);
      return adminJson(
        {
          error: saveError.message.includes("platform_settings")
            ? "Run migration 0012_platform_settings.sql in Supabase SQL Editor first."
            : saveError.message,
        },
        400
      );
    }

    const oldPath = extractBucketObjectPath(existing?.qr_image_url);
    if (oldPath && oldPath !== filePath) {
      await admin.storage.from(PLATFORM_BUCKET).remove([oldPath]);
    }

    await admin.from("audit_logs").insert({
      shop_id: null,
      actor_id: auth.user.id,
      action: "admin.platform_qr_uploaded",
      entity_type: "platform_settings",
      entity_id: null,
      meta: { qr_image_url: publicUrl, ip: auth.ip },
    });

    return adminJson({
      ok: true,
      settings: {
        upi_id: data.upi_id ?? "",
        upi_payee_name: data.upi_payee_name ?? "KiranaMitra",
        whatsapp_phone: data.whatsapp_phone ?? "",
        qr_image_url: data.qr_image_url ?? publicUrl,
        price_inr: Number(data.price_inr) || 199,
        updated_at: data.updated_at ?? null,
      },
    });
  } catch (err) {
    return adminJson(
      { error: err instanceof Error ? err.message : "QR upload failed" },
      500
    );
  }
}
