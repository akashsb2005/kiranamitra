import type { Metadata } from "next";
import { DemoVideoStudio } from "@/components/demo/DemoVideoStudio";

export const metadata: Metadata = {
  title: "KiranaMitra — Complete English + ಕನ್ನಡ Training Video (APK to Full Use)",
  description:
    "22-step easy English & Kannada training video starting from downloading & installing the APK, creating your account, shop setup, billing, QR orders, dual bills, Udhaar 360°, reports & 3D themes.",
};

export default function DemoPage() {
  return <DemoVideoStudio />;
}
