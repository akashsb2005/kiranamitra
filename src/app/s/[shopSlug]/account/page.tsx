import { notFound } from "next/navigation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getCustomerSessionFromCookies } from "@/lib/customer-auth";
import { CustomerPortalClient } from "@/components/storefront/CustomerPortalClient";

export const dynamic = "force-dynamic";

export default async function CustomerAccountPage({
  params,
}: {
  params: Promise<{ shopSlug: string }>;
}) {
  const { shopSlug } = await params;
  const admin = createAdminSupabaseClient();

  const { data: shop } = await admin
    .from("shops")
    .select("id, name, name_local, slug, phone, address, theme_preset, theme_bg_url")
    .eq("slug", shopSlug.toLowerCase())
    .eq("is_active", true)
    .maybeSingle();

  if (!shop) notFound();

  const session = await getCustomerSessionFromCookies(shop.slug);
  let initialCustomer = null;
  let initialOrders: unknown[] = [];
  let initialBills: unknown[] = [];
  let initialLedger: unknown[] = [];

  if (session && session.shopId === shop.id) {
    const { data: customer } = await admin
      .from("customers")
      .select("id, name, phone, username, email, address, udhaar_balance, registered_at")
      .eq("id", session.customerId)
      .eq("shop_id", shop.id)
      .maybeSingle();

    if (customer) {
      initialCustomer = {
        ...customer,
        udhaar_balance: Number(customer.udhaar_balance ?? 0),
      };

      const [{ data: orders }, { data: bills }, { data: ledger }] = await Promise.all([
        admin
          .from("orders")
          .select(
            "id, order_number, customer_order_seq, status, payment_method, payment_status, subtotal, gst_total, total_amount, fulfillment_type, delivery_address, bill_id, created_at, order_items(id, product_name_snapshot, unit_snapshot, qty, unit_sell_price, gst_rate, gst_amount, line_total)"
          )
          .eq("shop_id", shop.id)
          .eq("customer_id", customer.id)
          .order("created_at", { ascending: false })
          .limit(30),
        admin
          .from("bills")
          .select(
            "id, bill_number, payment_method, payment_status, subtotal, discount_amount, gst_total, total_amount, paid_amount, udhaar_amount, previous_balance, new_balance, billed_at, status, bill_items(id, product_name_snapshot, unit_snapshot, qty, unit_sell_price, gst_rate, gst_amount, line_total)"
          )
          .eq("shop_id", shop.id)
          .eq("customer_id", customer.id)
          .eq("status", "completed")
          .order("billed_at", { ascending: false })
          .limit(30),
        admin
          .from("udhaar_ledger")
          .select("id, entry_type, amount, balance_after, payment_mode, note, created_at")
          .eq("shop_id", shop.id)
          .eq("customer_id", customer.id)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      initialOrders = orders ?? [];
      initialBills = bills ?? [];
      initialLedger = ledger ?? [];
    }
  }

  return (
    <CustomerPortalClient
      shop={shop}
      initialCustomer={initialCustomer}
      initialOrders={initialOrders as never[]}
      initialBills={initialBills as never[]}
      initialLedger={initialLedger as never[]}
    />
  );
}
