import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n/provider";
import { getRequestLocale } from "@/lib/auth/context";
import { PwaRegister } from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "KiranaMitra — Smart Digital Counter for Retail & Wholesale Shops",
  description:
    "Mobile-first SaaS PWA for Indian retail & wholesale shops (grocery, spices, dry fruits, stationery, textiles, bakery, furniture & more): barcode stock, GST billing, QR ordering, UPI/Cash, Udhaar 360° & Kannada support.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialLocale = await getRequestLocale();

  return (
    <html lang={initialLocale}>
      <body className="font-sans antialiased bg-slate-50 text-slate-900 min-h-screen">
        <I18nProvider initialLocale={initialLocale}>
          <PwaRegister />
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
