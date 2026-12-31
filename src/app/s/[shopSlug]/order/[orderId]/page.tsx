import { notFound } from "next/navigation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getPaymentProvider } from "@/lib/payments";
import { isEnvConfigured } from "@/lib/utils";
import {
  OrderTrackerClient,
  type TrackedOrderPayload,
} from "@/components/storefront/OrderTrackerClient";
import type { FulfillmentType, OrderPaymentMethod, OrderStatus, PaymentStatus } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function OrderStatusPage({
  params,
}: {
  params: Promise<{ shopSlug: string; orderId: string }>;
}) {
  const { shopSlug, orderId } = await params;
  if (!isEnvConfigured()) {
    return <div className="p-8 text-center text-sm">Supabase is not configured.</div>;
  }

  const admin = createAdminSupabaseClient();
  const { data: shop } = await admin
    .from("shops")
    .select("id, name, name_local, slug, phone, upi_id, upi_payee_name, theme_preset, theme_bg_url")
    .eq("slug", shopSlug.toLowerCase())
    .eq("is_active", true)
    .maybeSingle();

  if (!shop) notFound();

  const { data: order } = await admin
    .from("orders")
    .select(
      "id, order_number, customer_id, customer_phone, customer_order_seq, customer_name, fulfillment_type, payment_method, payment_status, status, total_amount, payment_proof_path, payment_proof_uploaded_at, created_at, updated_at, order_items(product_name_snapshot, unit_snapshot, qty, line_total)"
    )
    .eq("id", orderId)
    .eq("shop_id", shop.id)
    .maybeSingle();

  if (!order) notFound();

  // Show ONLY this customer's isolated order number (Order #1, #2...), NEVER shop-wide total!
  let customerSeq = Number(order.customer_order_seq ?? 0);
  if (!customerSeq) {
    const countQuery = admin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shop.id)
      .lte("created_at", order.created_at);
    if (order.customer_id) {
      countQuery.eq("customer_id", order.customer_id);
    } else {
      countQuery.eq("customer_phone", order.customer_phone);
    }
    const { count } = await countQuery;
    customerSeq = Math.max(1, count ?? 1);
  }
  const customerOrderLabel = `Order #${customerSeq}`;

  let payment: { upiUri?: string; upiId?: string } | null = null;
  if (
    order.payment_method === "upi" &&
    order.payment_status !== "paid" &&
    order.status !== "rejected" &&
    order.status !== "cancelled"
  ) {
    const init = getPaymentProvider("manual_upi").initiate({
      orderNumber: `ORDER-${customerSeq}`,
      amount: Number(order.total_amount),
      shopName: shop.upi_payee_name || shop.name,
      upiId: shop.upi_id,
      upiPayeeName: shop.upi_payee_name,
    });
    payment = { upiUri: init.upiUri, upiId: init.upiId };
  }

  const initialData: TrackedOrderPayload = {
    shop: {
      name: shop.name,
      name_local: shop.name_local,
      slug: shop.slug,
      phone: shop.phone,
      theme_preset: shop.theme_preset,
      theme_bg_url: shop.theme_bg_url,
    },
    order: {
      order_id: order.id,
      order_number: customerOrderLabel,
      customer_name: order.customer_name,
      fulfillment_type: order.fulfillment_type as FulfillmentType,
      payment_method: order.payment_method as OrderPaymentMethod,
      payment_status: order.payment_status as PaymentStatus,
      status: order.status as OrderStatus,
      total_amount: Number(order.total_amount),
      proof_uploaded: Boolean(order.payment_proof_path),
      proof_uploaded_at: order.payment_proof_uploaded_at ?? null,
      created_at: order.created_at,
      updated_at: order.updated_at,
      items: (order.order_items ?? []).map(
        (i: {
          product_name_snapshot: string;
          unit_snapshot: string;
          qty: number;
          line_total: number;
        }) => ({
          name: i.product_name_snapshot,
          unit: i.unit_snapshot,
          qty: Number(i.qty),
          line_total: Number(i.line_total),
        })
      ),
    },
    payment,
  };

  return <OrderTrackerClient initialData={initialData} />;
}
