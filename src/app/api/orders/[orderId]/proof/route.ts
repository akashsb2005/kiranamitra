import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROOF_BUCKET = "payment-proofs";
const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

/**
 * Owner / authorized shop member endpoint to view a customer's UPI payment screenshot.
 * Strictly isolated by shop_id — generates a short-lived private signed URL.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { orderId } = await context.params;
    if (!UUID_RE.test(orderId)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminSupabaseClient();
    const { data: order } = await admin
      .from("orders")
      .select(
        "id, shop_id, order_number, payment_proof_path, payment_proof_uploaded_at, payment_proof_note"
      )
      .eq("id", orderId)
      .maybeSingle();

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Verify caller belongs to THIS exact shop (or is platform admin)
    const [{ data: membership }, { data: profile }] = await Promise.all([
      admin
        .from("shop_members")
        .select("id")
        .eq("shop_id", order.shop_id)
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle(),
      admin
        .from("profiles")
        .select("is_platform_admin")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (!membership && !profile?.is_platform_admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!order.payment_proof_path) {
      return NextResponse.json(
        { error: "No payment screenshot uploaded for this order." },
        { status: 404 }
      );
    }

    const { data: signed, error: signErr } = await admin.storage
      .from(PROOF_BUCKET)
      .createSignedUrl(order.payment_proof_path, SIGNED_URL_TTL_SECONDS);

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json(
        { error: signErr?.message || "Could not load screenshot" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        order_number: order.order_number,
        signed_url: signed.signedUrl,
        note: order.payment_proof_note ?? null,
        uploaded_at: order.payment_proof_uploaded_at ?? null,
        expires_in_seconds: SIGNED_URL_TTL_SECONDS,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
