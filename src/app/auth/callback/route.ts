import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";
  const safeNext = next.startsWith("/") ? next : "/dashboard";

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      // Always honor password reset redirects first
      if (safeNext === "/reset-password" || safeNext.startsWith("/reset-password?")) {
        return NextResponse.redirect(`${origin}/reset-password`);
      }

      // Never send an existing shop owner back to /onboarding!
      const [{ data: membership }, { data: profile }] = await Promise.all([
        supabase
          .from("shop_members")
          .select("shop_id")
          .eq("user_id", data.user.id)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("is_platform_admin")
          .eq("id", data.user.id)
          .maybeSingle(),
      ]);

      if (membership?.shop_id) {
        const dest = safeNext === "/onboarding" ? "/dashboard" : safeNext;
        return NextResponse.redirect(`${origin}${dest}`);
      }
      if (profile?.is_platform_admin && safeNext !== "/onboarding") {
        return NextResponse.redirect(`${origin}/admin`);
      }
      return NextResponse.redirect(`${origin}/onboarding`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}

