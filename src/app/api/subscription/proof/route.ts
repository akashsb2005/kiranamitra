import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getPlatformPaymentSettings } from "@/lib/platform-settings";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = "renewal-proofs";
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

async function verifyOwner(shopId: string) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const admin = createAdminSupabaseClient();
  const { data: member } = await admin
    .from("shop_members")
    .select("role")
    .eq("shop_id", shopId)
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!member || member.role !== "owner") {
    return { error: NextResponse.json({ error: "Shop owner only" }, { status: 403 }) };
  }

  return { user, admin };
}

export async function GET(request: Request) {
  const shopId = new URL(request.url).searchParams.get("shop_id") ?? "";
  if (!UUID_RE.test(shopId)) {
    return NextResponse.json({ error: "Valid shop_id required" }, { status: 400 });
  }

  const auth = await verifyOwner(shopId);
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.admin
    .from("subscription_payment_proofs")
    .select("id, amount_inr, utr_ref, status, admin_note, reviewed_at, created_at")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false })
    .limit(5);

  if (error) {
    return NextResponse.json({
      ok: true,
      proofs: [],
      tableReady: false,
    });
  }

  return NextResponse.json(
    { ok: true, proofs: data ?? [], tableReady: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const shopId = String(formData.get("shop_id") ?? "").trim();
    const utrRef = String(formData.get("utr_ref") ?? "").trim().slice(0, 80);
    const file = formData.get("file");

    if (!UUID_RE.test(shopId)) {
      return NextResponse.json({ error: "Valid shop_id required" }, { status: 400 });
    }

    const auth = await verifyOwner(shopId);
    if ("error" in auth) return auth.error;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Select your payment screenshot image first." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only PNG, JPG, or WebP screenshots are allowed." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Screenshot must be under 3 MB." },
        { status: 400 }
      );
    }

    // Ensure private bucket exists even before SQL migration bucket insert
    await auth.admin.storage.createBucket(BUCKET, {
      public: false,
      fileSizeLimit: MAX_BYTES,
      allowedMimeTypes: Object.keys(ALLOWED_TYPES),
    });

    const settings = await getPlatformPaymentSettings();
    const amountInr = Number(settings.price_inr) || 199;
    const buffer = Buffer.from(await file.arrayBuffer());
    const filePath = `${shopId}/renewal-${Date.now()}.${ext}`;

    const { error: uploadErr } = await auth.admin.storage
      .from(BUCKET)
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
        cacheControl: "3600",
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const { data: inserted, error: insertErr } = await auth.admin
      .from("subscription_payment_proofs")
      .insert({
        shop_id: shopId,
        submitted_by: auth.user.id,
        amount_inr: amountInr,
        utr_ref: utrRef || null,
        proof_path: filePath,
        status: "pending",
      })
      .select("id, amount_inr, utr_ref, status, admin_note, reviewed_at, created_at")
      .single();

    if (insertErr) {
      await auth.admin.storage.from(BUCKET).remove([filePath]);
      return NextResponse.json(
        {
          error: insertErr.message.includes("subscription_payment_proofs")
            ? "Run migration 0022_subscription_payment_proofs.sql in Supabase SQL Editor first."
            : insertErr.message,
        },
        { status: 400 }
      );
    }

    await auth.admin.from("audit_logs").insert({
      shop_id: shopId,
      actor_id: auth.user.id,
      action: "subscription.proof_submitted",
      entity_type: "subscription_payment_proof",
      entity_id: inserted.id,
      meta: { amount_inr: amountInr, utr_ref: utrRef || null },
    });

    return NextResponse.json({ ok: true, proof: inserted });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload screenshot" },
      { status: 500 }
    );
  }
}
