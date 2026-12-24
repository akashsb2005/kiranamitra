import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { computeShopWritability } from "@/lib/utils";
import type { Shop } from "@/types/database";

const addStaffSchema = z.object({
  shop_id: z.string().uuid(),
  email: z.string().trim().email("Enter a valid email address"),
});

async function requireOwner(shopId: string) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const { data: membership } = await supabase
    .from("shop_members")
    .select("role, shop:shops(*)")
    .eq("shop_id", shopId)
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!membership || membership.role !== "owner" || !membership.shop) {
    return { error: NextResponse.json({ error: "Owner access required" }, { status: 403 }) };
  }
  const shop = (Array.isArray(membership.shop) ? membership.shop[0] : membership.shop) as Shop;
  return { user, shop };
}

export async function GET(request: Request) {
  const shopId = new URL(request.url).searchParams.get("shop_id");
  if (!shopId) return NextResponse.json({ error: "shop_id required" }, { status: 400 });

  const auth = await requireOwner(shopId);
  if ("error" in auth) return auth.error;

  const admin = createAdminSupabaseClient();
  const { data: members } = await admin
    .from("shop_members")
    .select("id, user_id, role, is_active, created_at")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: true });

  const { data: profiles } = await admin
    .from("profiles")
    .select("id, full_name, phone")
    .in(
      "id",
      (members ?? []).map((m) => m.user_id)
    );

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const result = (members ?? []).map((m) => ({
    ...m,
    full_name: profileMap.get(m.user_id)?.full_name || "Staff Member",
    phone: profileMap.get(m.user_id)?.phone || null,
  }));

  return NextResponse.json({ ok: true, members: result });
}

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = addStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request" },
      { status: 400 }
    );
  }

  const auth = await requireOwner(parsed.data.shop_id);
  if ("error" in auth) return auth.error;

  if (!computeShopWritability(auth.shop).isWritable) {
    return NextResponse.json({ error: "Subscription is read-only" }, { status: 402 });
  }

  const admin = createAdminSupabaseClient();
  const { data: usersData, error: listErr } = await admin.auth.admin.listUsers({
    perPage: 1000,
  });
  if (listErr) {
    return NextResponse.json({ error: listErr.message }, { status: 500 });
  }

  const target = usersData.users.find(
    (u) => u.email?.toLowerCase() === parsed.data.email.toLowerCase()
  );
  if (!target) {
    return NextResponse.json(
      {
        error:
          "No account found for that email yet. Ask your staff member to sign up first, then add them here.",
      },
      { status: 404 }
    );
  }

  const { error } = await admin.from("shop_members").upsert(
    {
      shop_id: parsed.data.shop_id,
      user_id: target.id,
      role: "staff",
      is_active: true,
      invited_by: auth.user.id,
    },
    { onConflict: "shop_id,user_id" }
  );
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const body = (await request.json()) as {
    shop_id?: string;
    member_id?: string;
    is_active?: boolean;
  };
  if (!body.shop_id || !body.member_id || typeof body.is_active !== "boolean") {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const auth = await requireOwner(body.shop_id);
  if ("error" in auth) return auth.error;

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("shop_members")
    .update({ is_active: body.is_active })
    .eq("id", body.member_id)
    .eq("shop_id", body.shop_id)
    .neq("role", "owner"); // Prevent owner from locking themselves out

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

