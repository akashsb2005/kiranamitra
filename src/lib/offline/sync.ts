import { getQueuedBills, removeQueuedBill, updateQueuedBill } from "./db";

export interface SyncResult {
  synced: number;
  failed: number;
  remaining: number;
}

/**
 * Replays queued counter bills in FIFO order to /api/billing/sync.
 * Safe to call repeatedly: every bill carries client_bill_id for idempotency.
 */
export async function syncOfflineBills(shopId: string): Promise<SyncResult> {
  if (typeof window === "undefined" || !navigator.onLine) {
    const queue = await getQueuedBills(shopId);
    return { synced: 0, failed: 0, remaining: queue.length };
  }

  const queue = await getQueuedBills(shopId);
  let synced = 0;
  let failed = 0;

  for (const bill of queue) {
    await updateQueuedBill({ ...bill, sync_status: "syncing" });
    try {
      const res = await fetch("/api/billing/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: bill.shop_id,
          client_bill_id: bill.client_bill_id,
          items: bill.items.map((item) => ({
            product_id: item.product_id,
            batch_id: item.batch_id ?? null,
            qty: item.qty,
            unit_sell_price: item.unit_sell_price,
            update_product_price: item.update_product_price ?? false,
          })),
          payment_method: bill.payment_method,
          paid_amount: bill.paid_amount,
          discount_amount: bill.discount_amount,
          customer_id: bill.customer_id,
          offline_created: true,
          billed_at: bill.billed_at,
          notes: bill.notes ?? "",
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }

      await removeQueuedBill(bill.client_bill_id);
      synced += 1;
    } catch (err) {
      failed += 1;
      await updateQueuedBill({
        ...bill,
        sync_status: "failed",
        attempts: bill.attempts + 1,
        last_error: err instanceof Error ? err.message : "Sync failed",
      });
    }
  }

  const remaining = (await getQueuedBills(shopId)).length;
  return { synced, failed, remaining };
}

