import type { Metadata } from "next";
import { DemoVideoStudio } from "@/components/demo/DemoVideoStudio";

export const metadata: Metadata = {
  title: "KiranaMitra — Complete English + ಕನ್ನಡ Training Video (20 Steps)",
  description:
    "Easy, everyday-language 20-chapter HD training video in English & Kannada covering every button and corner of KiranaMitra for shop owners and customers.",
};

export default function DemoPage() {
  return <DemoVideoStudio />;
}
