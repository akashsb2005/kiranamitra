import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createBillSchema } from "@/lib/validation/phase2-to-5";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createBillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bill payload" },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase.rpc("create_counter_bill", {
      p_shop_id: parsed.data.shop_id,
      p_client_bill_id: parsed.data.client_bill_id,
      p_items: parsed.data.items,
      p_payment_method: parsed.data.payment_method,
      p_paid_amount: parsed.data.paid_amount ?? null,
      p_discount_amount: parsed.data.discount_amount,
      p_customer_id: parsed.data.customer_id ?? null,
      p_offline_created: parsed.data.offline_created,
      p_billed_at: parsed.data.billed_at ?? null,
      p_notes: parsed.data.notes || null,
    });

    if (error) {
      const status = error.message.includes("FORBIDDEN")
        ? 403
        : error.message.includes("SUBSCRIPTION_READ_ONLY")
        ? 402
        : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ ok: true, bill: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

