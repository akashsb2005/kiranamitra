import { getActiveShopContext } from "@/lib/auth/context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { IotClient } from "@/components/iot/IotClient";
import type { IotDevice, Product } from "@/types/database";

export default async function IotPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const supabase = await createServerSupabaseClient();
  const [{ data: devices }, { data: products }] = await Promise.all([
    supabase
      .from("iot_devices")
      .select(
        "id, shop_id, product_id, device_code, label, mqtt_username, tare_weight_kg, max_capacity_kg, low_weight_threshold_kg, calibration_factor, last_weight_kg, last_seen_at, is_low_stock, is_active, created_at, updated_at, product:products(id, name, unit)"
      )
      .eq("shop_id", ctx.shop.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("id, name, unit")
      .eq("shop_id", ctx.shop.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  return (
    <IotClient
      shopId={ctx.shop.id}
      isOwner={ctx.role === "owner" || ctx.isPlatformAdmin}
      isWritable={ctx.isWritable}
      initialDevices={(devices ?? []) as unknown as IotDevice[]}
      products={(products ?? []) as Pick<Product, "id" | "name" | "unit">[]}
    />
  );
}

