import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isEnvConfigured } from "@/lib/utils";
import { AdminClient } from "@/components/admin/AdminClient";
import type { Shop } from "@/types/database";

export default async function AdminPage() {
  if (!isEnvConfigured()) {
    return (
      <div className="p-8 text-center text-sm text-slate-600">
        Platform admin requires Supabase environment variables.
      </div>
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_platform_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_platform_admin) redirect("/dashboard");

  const admin = createAdminSupabaseClient();
  const { data: shops } = await admin
    .from("shops")
    .select("*")
    .order("created_at", { ascending: false });

  return <AdminClient initialShops={(shops ?? []) as Shop[]} />;
}

