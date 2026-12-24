import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { UdhaarClient } from "@/components/udhaar/UdhaarClient";
import type { Customer } from "@/types/database";

export default async function UdhaarPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const supabase = await createServerSupabaseClient();
  const { data: customers } = await supabase
    .from("customers")
    .select("*")
    .eq("shop_id", ctx.shop.id)
    .eq("is_active", true)
    .order("udhaar_balance", { ascending: false });

  return (
    <UdhaarClient
      shop={ctx.shop}
      isWritable={ctx.isWritable}
      initialCustomers={(customers ?? []) as Customer[]}
    />
  );
}

