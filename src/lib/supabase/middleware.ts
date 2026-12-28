import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isEnvConfigured } from "@/lib/utils";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/products",
  "/stock-in",
  "/billing",
  "/orders",
  "/udhaar",
  "/reports",
  "/iot",
  "/settings",
  "/onboarding",
  "/admin",
];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  if (!isEnvConfigured()) {
    return supabaseResponse;
  }

  const pathname = request.nextUrl.pathname;

  // Never block the dedicated Admin Portal login page
  if (pathname === "/admin/login") {
    return supabaseResponse;
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // Skip external Supabase Auth round-trip on public pages & API routes
  // (API routes enforce their own auth; protected pages still refresh session cookies).
  if (!isProtected) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options?: Parameters<typeof supabaseResponse.cookies.set>[2];
          }>
        ) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, {
              ...options,
              path: "/",
              sameSite: "lax",
              // Persist auth cookies across app restarts (1 year), while preserving sign-out deletions
              ...(value ? { maxAge: Math.max(options?.maxAge ?? 0, 31536000) } : {}),
            })
          );
        },
      },
    }
  );

  // Fast local cookie check first (0ms) — avoids redundant Auth network call on every tap.
  // If cookie is missing -> redirect immediately. If present, getSession() validates expiry
  // locally and only hits Supabase Auth when the access token actually needs refreshing (~once/hr).
  // Authoritative cryptographic verification (supabase.auth.getUser()) still runs once inside
  // getActiveShopContext(), /admin, and every API route before returning any data.
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));

  if (!hasAuthCookie) {
    const loginUrl = request.nextUrl.clone();
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      loginUrl.pathname = "/admin/login";
      return NextResponse.redirect(loginUrl);
    }
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    const loginUrl = request.nextUrl.clone();
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      loginUrl.pathname = "/admin/login";
      return NextResponse.redirect(loginUrl);
    }
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}
