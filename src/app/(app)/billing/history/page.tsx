import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { BillsHistoryClient } from "@/components/billing/BillsHistoryClient";
import type { Bill } from "@/types/database";

export default async function BillsHistoryPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const supabase = await createServerSupabaseClient();
  const { data: bills } = await supabase
    .from("bills")
    .select("*, bill_items(*)")
    .eq("shop_id", ctx.shop.id)
    .order("billed_at", { ascending: false })
    .limit(60);

  return (
    <BillsHistoryClient
      shop={ctx.shop}
      isOwner={ctx.role === "owner" || ctx.isPlatformAdmin}
      isWritable={ctx.isWritable}
      initialBills={(bills ?? []) as Bill[]}
    />
  );
}

