import { getActiveShopContext } from "@/lib/auth/context";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  const platformUpiId =
    process.env.PLATFORM_UPI_ID || process.env.NEXT_PUBLIC_PLATFORM_UPI_ID || "";
  const platformUpiName =
    process.env.PLATFORM_UPI_NAME ||
    process.env.NEXT_PUBLIC_PLATFORM_UPI_NAME ||
    process.env.NEXT_PUBLIC_APP_NAME ||
    "KiranaMitra";
  const platformWhatsapp =
    process.env.PLATFORM_WHATSAPP || process.env.NEXT_PUBLIC_PLATFORM_WHATSAPP || "";
  const subscriptionPriceInr =
    Number(process.env.NEXT_PUBLIC_SUBSCRIPTION_PRICE_INR) || 299;
  const razorpayEnabled = Boolean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID);

  return (
    <SettingsClient
      shop={ctx.shop}
      role={ctx.role}
      isWritable={ctx.isWritable}
      trialDaysLeft={ctx.trialDaysLeft}
      trialMinutesLeft={ctx.trialMinutesLeft}
      platformUpiId={platformUpiId}
      platformUpiName={platformUpiName}
      platformWhatsapp={platformWhatsapp}
      subscriptionPriceInr={subscriptionPriceInr}
      razorpayEnabled={razorpayEnabled}
    />
  );
}
