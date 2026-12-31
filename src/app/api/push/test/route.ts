import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getPushConfigStatus, sendOrderPushToShop } from "@/lib/push/send-order-push";

async function verifyMember(shopId: string) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const { data: member } = await supabase
    .from("shop_members")
    .select("id")
    .eq("shop_id", shopId)
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!member) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { user };
}

export async function GET(request: Request) {
  const shopId = new URL(request.url).searchParams.get("shop_id");
  if (!shopId) {
    return NextResponse.json({ error: "shop_id required" }, { status: 400 });
  }
  const auth = await verifyMember(shopId);
  if ("error" in auth) return auth.error;

  const cfg = getPushConfigStatus();
  const admin = createAdminSupabaseClient();

  const [webRes, nativeRes] = await Promise.all([
    admin
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shopId)
      .eq("is_active", true),
    admin
      .from("native_push_tokens")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shopId)
      .eq("is_active", true),
  ]);

  return NextResponse.json({
    ok: true,
    vapidConfigured: cfg.vapidConfigured,
    fcmConfigured: cfg.fcmConfigured,
    fcmError: cfg.fcmError,
    webSubscriptions: webRes.error ? 0 : webRes.count ?? 0,
    nativeTokens: nativeRes.error ? 0 : nativeRes.count ?? 0,
    tablesReady: {
      push_subscriptions: !webRes.error,
      native_push_tokens: !nativeRes.error,
    },
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { shop_id?: string };
  if (!body.shop_id) {
    return NextResponse.json({ error: "shop_id required" }, { status: 400 });
  }
  const auth = await verifyMember(body.shop_id);
  if ("error" in auth) return auth.error;

  const report = await sendOrderPushToShop({
    shopId: body.shop_id,
    orderNumber: "TEST-RING",
    customerName: "System Test",
    totalAmount: 199,
    paymentMethod: "upi",
    reason: "test",
  });

  return NextResponse.json({ ok: true, report });
}
