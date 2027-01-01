import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const BUCKET = "renewal-proofs";
const SIGNED_URL_TTL = 300; // 5 minutes

export async function GET() {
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

  const admin = createAdminSupabaseClient();
  const { data: rows, error } = await admin
    .from("subscription_payment_proofs")
    .select("id, shop_id, amount_inr, utr_ref, proof_path, status, admin_note, reviewed_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({
      ok: true,
      proofs: [],
      tableReady: false,
      error: error.message,
    });
  }

  const [{ data: shops }, { data: signedList }] = await Promise.all([
    admin.from("shops").select("id, name, slug, phone, subscription_status"),
    rows && rows.length > 0
      ? admin.storage
          .from(BUCKET)
          .createSignedUrls(
            rows.map((r) => r.proof_path),
            SIGNED_URL_TTL
          )
      : Promise.resolve({ data: [] as Array<{ path: string | null; signedUrl: string }> }),
  ]);

  const shopMap = new Map((shops ?? []).map((s) => [s.id, s]));
  const urlMap = new Map(
    (signedList ?? []).filter((s) => s.path).map((s) => [s.path as string, s.signedUrl])
  );

  const proofs = (rows ?? []).map((r) => {
    const sh = shopMap.get(r.shop_id);
    return {
      id: r.id,
      shop_id: r.shop_id,
      shop_name: sh?.name ?? "Unknown Shop",
      shop_slug: sh?.slug ?? "",
      shop_phone: sh?.phone ?? "",
      shop_status: sh?.subscription_status ?? "unknown",
      amount_inr: Number(r.amount_inr),
      utr_ref: r.utr_ref ?? null,
      signed_url: urlMap.get(r.proof_path) ?? null,
      status: r.status as "pending" | "approved" | "rejected",
      admin_note: r.admin_note ?? null,
      reviewed_at: r.reviewed_at ?? null,
      created_at: r.created_at,
    };
  });

  return NextResponse.json(
    { ok: true, proofs, tableReady: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}
