import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendOrderPushToShop } from "@/lib/push/send-order-push";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROOF_BUCKET = "payment-proofs";
const MAX_PROOF_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/**
 * Customer uploads a UPI payment screenshot for their own order.
 * Stored in a PRIVATE bucket (`public: false`) — only viewable inside the
 * respective shop owner's portal via short-lived signed URLs.
 * NEVER auto-marks the order 'paid' — sets 'awaiting_verification' only.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string; orderId: string }> }
) {
  try {
    const { slug, orderId } = await context.params;
    if (!UUID_RE.test(orderId)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimit(`proof:${slug}:${orderId}:${ip}`, 8, 600);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawNote = String(formData.get("note") ?? "").trim().slice(0, 64);

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Select a payment screenshot image first." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Upload a PNG, JPG, or WebP screenshot." },
        { status: 400 }
      );
    }

    if (file.size > MAX_PROOF_BYTES) {
      return NextResponse.json(
        { error: "Screenshot must be under 2 MB." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: shop } = await admin
      .from("shops")
      .select("id, slug, is_active")
      .eq("slug", slug.toLowerCase())
      .eq("is_active", true)
      .maybeSingle();

    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const { data: order } = await admin
      .from("orders")
      .select(
        "id, order_number, customer_name, total_amount, payment_method, payment_status, status, payment_proof_path"
      )
      .eq("id", orderId)
      .eq("shop_id", shop.id)
      .maybeSingle();

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.payment_method !== "upi") {
      return NextResponse.json(
        { error: "Payment screenshots are only accepted for UPI orders." },
        { status: 400 }
      );
    }

    if (order.payment_status === "paid") {
      return NextResponse.json(
        { error: "This order is already marked paid." },
        { status: 400 }
      );
    }

    if (order.status === "cancelled" || order.status === "rejected") {
      return NextResponse.json(
        { error: "Cannot upload proof for a cancelled or rejected order." },
        { status: 400 }
      );
    }

    // Ensure PRIVATE bucket exists even if migration bucket insert wasn't run separately
    await admin.storage.createBucket(PROOF_BUCKET, {
      public: false,
      fileSizeLimit: MAX_PROOF_BYTES,
      allowedMimeTypes: Object.keys(ALLOWED_TYPES),
    });

    const buffer = Buffer.from(await file.arrayBuffer());
    const filePath = `${shop.id}/${order.id}/proof-${Date.now()}.${ext}`;
    const { error: uploadErr } = await admin.storage
      .from(PROOF_BUCKET)
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const { error: updateErr } = await admin
      .from("orders")
      .update({
        payment_proof_path: filePath,
        payment_proof_uploaded_at: nowIso,
        payment_proof_note: rawNote || null,
        payment_status: "awaiting_verification",
        updated_at: nowIso,
      })
      .eq("id", order.id)
      .eq("shop_id", shop.id);

    if (updateErr) {
      await admin.storage.from(PROOF_BUCKET).remove([filePath]);
      return NextResponse.json(
        {
          error: updateErr.message.includes("payment_proof_path")
            ? "Run migration 0014_upi_payment_proofs.sql in Supabase SQL Editor first."
            : updateErr.message,
        },
        { status: 400 }
      );
    }

    // Clean up previous proof file if customer replaced it
    if (order.payment_proof_path && order.payment_proof_path !== filePath) {
      await admin.storage.from(PROOF_BUCKET).remove([order.payment_proof_path]);
    }

    // Notify shop owner via live alerts bell
    await admin.from("alerts").insert({
      shop_id: shop.id,
      alert_type: "new_order",
      severity: "info",
      title_key: "alerts.newOrder",
      payload: {
        order_number: order.order_number,
        customer_name: `${order.customer_name} (UPI screenshot sent)`,
        total_amount: Number(order.total_amount),
        payment_method: "upi",
      },
      ref_type: "order",
      ref_id: order.id,
    });

    await sendOrderPushToShop({
      shopId: shop.id,
      orderNumber: order.order_number,
      customerName: order.customer_name,
      totalAmount: Number(order.total_amount),
      paymentMethod: "upi",
      reason: "upi_proof",
    });

    return NextResponse.json({
      ok: true,
      proof_uploaded: true,
      proof_uploaded_at: nowIso,
      payment_status: "awaiting_verification",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
