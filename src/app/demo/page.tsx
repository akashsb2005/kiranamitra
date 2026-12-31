import type { Metadata } from "next";
import { DemoVideoStudio } from "@/components/demo/DemoVideoStudio";

export const metadata: Metadata = {
  title: "KiranaMitra — Complete Owner & Customer Demo Video",
  description:
    "Interactive 12-chapter animated HD demo video showing how shop owners and customers use KiranaMitra for billing, QR orders, dual bills, Udhaar 360°, profit reports & 3D themes.",
};

export default function DemoPage() {
  return <DemoVideoStudio />;
}
