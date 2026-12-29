import { NextResponse } from "next/server";
import { getCustomerCookieName } from "@/lib/customer-auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const res = NextResponse.json({ ok: true });
  res.cookies.set(getCustomerCookieName(slug), "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
