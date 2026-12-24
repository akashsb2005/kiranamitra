import { getActiveShopContext } from "@/lib/auth/context";
import { QrPosterClient } from "@/components/settings/QrPosterClient";

export default async function QrPosterPage() {
  const ctx = await getActiveShopContext();
  if (!ctx) return null;

  return (
    <QrPosterClient
      shopName={ctx.shop.name}
      shopNameLocal={ctx.shop.name_local}
      shopSlug={ctx.shop.slug}
      upiId={ctx.shop.upi_id}
    />
  );
}

