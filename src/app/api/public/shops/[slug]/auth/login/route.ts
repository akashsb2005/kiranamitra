import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  CUSTOMER_COOKIE_OPTIONS,
  getCustomerCookieName,
  signCustomerSession,
  verifyCustomerPassword,
} from "@/lib/customer-auth";

const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your username or mobile number").max(120),
  password: z.string().min(4, "Enter your PIN / password").max(64),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const ip = getClientIp(request);

    const limit = await checkRateLimit(`cust_login:${slug}:${ip}`, 20, 900);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid login details" },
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

    const rawId = parsed.data.identifier.trim();
    const digitsOnly = rawId.replace(/\D/g, "");
    const cleanPhone = digitsOnly.length === 12 && digitsOnly.startsWith("91")
      ? digitsOnly.slice(2)
      : digitsOnly;

    let query = admin
      .from("customers")
      .select("id, name, phone, username, email, address, udhaar_balance, password_hash")
      .eq("shop_id", shop.id);

    if (/^\d{10}$/.test(cleanPhone)) {
      query = query.eq("phone", cleanPhone);
    } else {
      query = query.ilike("username", rawId.replace(/^@/, ""));
    }

    const { data: customer } = await query.maybeSingle();
    if (!customer || !verifyCustomerPassword(parsed.data.password, customer.password_hash)) {
      return NextResponse.json(
        { error: "Invalid username/mobile or PIN." },
        { status: 401 }
      );
    }

    const token = signCustomerSession({
      customerId: customer.id,
      shopId: shop.id,
      shopSlug: shop.slug,
    });

    const res = NextResponse.json({
      ok: true,
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        username: customer.username,
        email: customer.email,
        address: customer.address,
        udhaar_balance: Number(customer.udhaar_balance ?? 0),
      },
    });
    res.cookies.set(getCustomerCookieName(shop.slug), token, CUSTOMER_COOKIE_OPTIONS);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
