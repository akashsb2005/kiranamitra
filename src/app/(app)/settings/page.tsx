import { getActiveShopContext } from "@/lib/auth/context";
import { getPlatformPaymentSettings } from "@/lib/platform-settings";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const paymentSettings = await getPlatformPaymentSettings();
  const razorpayEnabled = Boolean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID);

  return (
    <SettingsClient
      shop={ctx.shop}
      role={ctx.role}
      isWritable={ctx.isWritable}
      trialDaysLeft={ctx.trialDaysLeft}
      trialMinutesLeft={ctx.trialMinutesLeft}
      platformUpiId={paymentSettings.upi_id}
      platformUpiName={paymentSettings.upi_payee_name}
      platformWhatsapp={paymentSettings.whatsapp_phone}
      platformQrUrl={paymentSettings.qr_image_url}
      subscriptionPriceInr={paymentSettings.price_inr}
      razorpayEnabled={razorpayEnabled}
    />
  );
}
