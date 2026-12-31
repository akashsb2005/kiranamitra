import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export interface PlatformPaymentSettings {
  upi_id: string;
  upi_payee_name: string;
  whatsapp_phone: string;
  qr_image_url: string | null;
  price_inr: number;
  updated_at: string | null;
}

/**
 * Loads platform payment settings (admin UPI ID, payee name, WhatsApp, real uploaded QR image).
 * Falls back cleanly to environment variables if migration 0012 has not been run yet.
 */
export async function getPlatformPaymentSettings(): Promise<PlatformPaymentSettings> {
  const envFallback: PlatformPaymentSettings = {
    upi_id: (
      process.env.PLATFORM_UPI_ID ||
      process.env.NEXT_PUBLIC_PLATFORM_UPI_ID ||
      "bagojiakash75@oksbi"
    )
      .trim()
      .replace(/\s+/g, ""),
    upi_payee_name: (
      process.env.PLATFORM_UPI_NAME ||
      process.env.NEXT_PUBLIC_PLATFORM_UPI_NAME ||
      process.env.NEXT_PUBLIC_APP_NAME ||
      "Akash Bagoji"
    ).trim(),
    whatsapp_phone: (
      process.env.PLATFORM_WHATSAPP ||
      process.env.NEXT_PUBLIC_PLATFORM_WHATSAPP ||
      ""
    ).trim(),
    qr_image_url: "/images/admin-upi-qr.jpg",
    price_inr: Number(process.env.NEXT_PUBLIC_SUBSCRIPTION_PRICE_INR) || 199,
    updated_at: null,
  };

  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("platform_settings")
      .select("upi_id, upi_payee_name, whatsapp_phone, qr_image_url, price_inr, updated_at")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) {
      return envFallback;
    }

    return {
      upi_id: (data.upi_id ?? "").trim() || envFallback.upi_id,
      upi_payee_name: (data.upi_payee_name ?? "").trim() || envFallback.upi_payee_name,
      whatsapp_phone: (data.whatsapp_phone ?? "").trim() || envFallback.whatsapp_phone,
      qr_image_url: data.qr_image_url ?? envFallback.qr_image_url,
      price_inr: Number(data.price_inr) || envFallback.price_inr,
      updated_at: data.updated_at ?? null,
    };
  } catch {
    return envFallback;
  }
}
