import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { PaymentMethod, Product } from "@/types/database";

export interface QueuedBillItem {
  product_id: string;
  batch_id?: string | null;
  product_name: string;
  unit: string;
  qty: number;
  unit_sell_price: number;
  update_product_price?: boolean;
  gst_rate?: number;
  line_total: number;
}

export interface QueuedBill {
  client_bill_id: string;
  shop_id: string;
  items: QueuedBillItem[];
  payment_method: PaymentMethod;
  paid_amount: number;
  discount_amount: number;
  subtotal: number;
  total_amount: number;
  customer_id: string | null;
  customer_name?: string | null;
  billed_at: string;
  notes?: string;
  sync_status: "pending" | "syncing" | "failed";
  last_error?: string;
  attempts: number;
}

interface KiranaOfflineDB extends DBSchema {
  products_cache: {
    key: string;
    value: Product;
    indexes: { "by-shop": string };
  };
  bill_queue: {
    key: string;
    value: QueuedBill;
    indexes: { "by-shop": string };
  };
}

let dbPromise: Promise<IDBPDatabase<KiranaOfflineDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<KiranaOfflineDB>("kiranamitra-offline", 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("products_cache")) {
          const store = db.createObjectStore("products_cache", { keyPath: "id" });
          store.createIndex("by-shop", "shop_id");
        }
        if (!db.objectStoreNames.contains("bill_queue")) {
          const queue = db.createObjectStore("bill_queue", { keyPath: "client_bill_id" });
          queue.createIndex("by-shop", "shop_id");
        }
      },
    });
  }
  return dbPromise;
}

export async function cacheProducts(shopId: string, products: Product[]): Promise<void> {
  if (typeof window === "undefined") return;
  const db = await getDb();
  const tx = db.transaction("products_cache", "readwrite");
  const existingKeys = await tx.store.index("by-shop").getAllKeys(shopId);
  for (const key of existingKeys) {
    await tx.store.delete(key);
  }
  for (const p of products) {
    await tx.store.put(p);
  }
  await tx.done;
}

export async function getCachedProducts(shopId: string): Promise<Product[]> {
  if (typeof window === "undefined") return [];
  const db = await getDb();
  return db.getAllFromIndex("products_cache", "by-shop", shopId);
}

export async function enqueueOfflineBill(bill: QueuedBill): Promise<void> {
  const db = await getDb();
  await db.put("bill_queue", bill);
}

export async function getQueuedBills(shopId: string): Promise<QueuedBill[]> {
  if (typeof window === "undefined") return [];
  const db = await getDb();
  const bills = await db.getAllFromIndex("bill_queue", "by-shop", shopId);
  return bills.sort((a, b) => a.billed_at.localeCompare(b.billed_at));
}

export async function updateQueuedBill(bill: QueuedBill): Promise<void> {
  const db = await getDb();
  await db.put("bill_queue", bill);
}

export async function removeQueuedBill(clientBillId: string): Promise<void> {
  const db = await getDb();
  await db.delete("bill_queue", clientBillId);
}

