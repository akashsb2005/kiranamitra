import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { indianPhoneSchema } from "@/lib/validation/schemas";
import {
  buildBaseUsername,
  CUSTOMER_COOKIE_OPTIONS,
  getCustomerCookieName,
  hashCustomerPassword,
  signCustomerSession,
} from "@/lib/customer-auth";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  phone: indianPhoneSchema,
  email: z.string().trim().email("Enter a valid email").max(160).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  password: z.string().min(4, "PIN / password must be at least 4 characters").max(64),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const ip = getClientIp(request);

    const limit = await checkRateLimit(`cust_reg:${slug}:${ip}`, 15, 3600);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many registrations. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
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

    // Check if phone already exists for this shop (could be an unregistered walk-in customer!)
    const { data: existing } = await admin
      .from("customers")
      .select("id, username, password_hash")
      .eq("shop_id", shop.id)
      .eq("phone", parsed.data.phone)
      .maybeSingle();

    if (existing?.password_hash) {
      return NextResponse.json(
        {
          error:
            "This mobile number is already registered for this shop. Please sign in instead.",
          username_hint: existing.username,
        },
        { status: 409 }
      );
    }

    // Generate unique username for this shop (e.g. ramesh_9845)
    const base = buildBaseUsername(parsed.data.name, parsed.data.phone);
    let candidate = base;
    for (let i = 0; i < 10; i++) {
      const { data: taken } = await admin
        .from("customers")
        .select("id")
        .eq("shop_id", shop.id)
        .ilike("username", candidate)
        .maybeSingle();
      if (!taken || taken.id === existing?.id) break;
      candidate = `${base}_${Math.floor(10 + Math.random() * 89)}`;
    }

    const passwordHash = hashCustomerPassword(parsed.data.password);
    const nowIso = new Date().toISOString();

    let saved: {
      id: string;
      name: string;
      phone: string;
      username: string;
      email: string | null;
      address: string | null;
      udhaar_balance: number;
    };

    if (existing) {
      // Upgrade existing walk-in/guest customer record — preserves ALL past bills & udhaar balance!
      const { data, error } = await admin
        .from("customers")
        .update({
          name: parsed.data.name,
          email: parsed.data.email || null,
          address: parsed.data.address || null,
          username: existing.username || candidate,
          password_hash: passwordHash,
          registered_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", existing.id)
        .eq("shop_id", shop.id)
        .select("id, name, phone, username, email, address, udhaar_balance")
        .single();
      if (error) throw error;
      saved = data as typeof saved;
    } else {
      const { data, error } = await admin
        .from("customers")
        .insert({
          shop_id: shop.id,
          name: parsed.data.name,
          phone: parsed.data.phone,
          email: parsed.data.email || null,
          address: parsed.data.address || null,
          username: candidate,
          password_hash: passwordHash,
          registered_at: nowIso,
          udhaar_balance: 0,
        })
        .select("id, name, phone, username, email, address, udhaar_balance")
        .single();
      if (error) throw error;
      saved = data as typeof saved;
    }

    const token = signCustomerSession({
      customerId: saved.id,
      shopId: shop.id,
      shopSlug: shop.slug,
    });

    const res = NextResponse.json(
      {
        ok: true,
        customer: {
          id: saved.id,
          name: saved.name,
          phone: saved.phone,
          username: saved.username,
          email: saved.email,
          address: saved.address,
          udhaar_balance: Number(saved.udhaar_balance ?? 0),
        },
      },
      { status: 201 }
    );
    res.cookies.set(getCustomerCookieName(shop.slug), token, CUSTOMER_COOKIE_OPTIONS);
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Registration failed";
    return NextResponse.json(
      {
        error: msg.includes("column")
          ? "Run migration 0013_customer_portal_dual_bills.sql in Supabase SQL Editor first."
          : msg,
      },
      { status: 500 }
    );
  }
}
