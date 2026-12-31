import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const tokenSchema = z.object({
  shop_id: z.string().uuid(),
  token: z.string().min(20).max(4000),
  platform: z.enum(["android", "ios"]).default("android"),
});

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = tokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid device token" },
        { status: 400 }
      );
    }

    const { data: member } = await supabase
      .from("shop_members")
      .select("id")
      .eq("shop_id", parsed.data.shop_id)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (!member) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { error } = await supabase.from("native_push_tokens").upsert(
      {
        shop_id: parsed.data.shop_id,
        user_id: user.id,
        token: parsed.data.token.trim(),
        platform: parsed.data.platform,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token" }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save device token" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { token?: string };
    if (!body.token) {
      return NextResponse.json({ error: "token required" }, { status: 400 });
    }

    await supabase
      .from("native_push_tokens")
      .delete()
      .eq("user_id", user.id)
      .eq("token", body.token);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete token" },
      { status: 500 }
    );
  }
}
