import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createRazorpaySubscription } from "@/lib/razorpay";

export async function POST(request: Request) {
  try {
    const { shop_id } = (await request.json()) as { shop_id?: string };
    if (!shop_id) {
      return NextResponse.json({ error: "shop_id is required" }, { status: 400 });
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
      .select("role, shop:shops(id, name, phone, razorpay_subscription_id)")
      .eq("shop_id", shop_id)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (!membership || membership.role !== "owner" || !membership.shop) {
      return NextResponse.json({ error: "Owner access required" }, { status: 403 });
    }

    const shop = (Array.isArray(membership.shop) ? membership.shop[0] : membership.shop) as {
      id: string;
      name: string;
      phone: string;
      razorpay_subscription_id: string | null;
    };

    const sub = await createRazorpaySubscription({
      shopId: shop.id,
      shopName: shop.name,
      ownerEmail: user.email,
      phone: shop.phone,
    });

    const admin = createAdminSupabaseClient();
    await admin
      .from("shops")
      .update({ razorpay_subscription_id: sub.id })
      .eq("id", shop.id);

    return NextResponse.json({
      ok: true,
      subscription_id: sub.id,
      short_url: sub.short_url ?? null,
      key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not start subscription" },
      { status: 500 }
    );
  }
}

