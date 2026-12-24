import { getActiveShopContext } from "@/lib/auth/context";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  return (
    <SettingsClient
      shop={ctx.shop}
      role={ctx.role}
      isWritable={ctx.isWritable}
      trialDaysLeft={ctx.trialDaysLeft}
    />
  );
}

