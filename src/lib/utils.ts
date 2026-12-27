import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Shop } from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(input: string): boolean {
  const digits = normalizeIndianPhone(input);
  return /^[6-9]\d{9}$/.test(digits);
}

/**
 * Computes whether a shop is currently allowed to make writes,
 * mirroring the Postgres `shop_is_writable(shop_id)` security helper.
 */
export function computeShopWritability(
  shop: Pick<Shop, "is_active" | "subscription_status" | "trial_ends_at" | "current_period_end" | "grace_until">,
  now: Date = new Date()
): { isWritable: boolean; trialDaysLeft: number; trialMinutesLeft: number } {
  if (!shop.is_active) {
    return { isWritable: false, trialDaysLeft: 0, trialMinutesLeft: 0 };
  }

  const nowMs = now.getTime();
  const trialEndMs = new Date(shop.trial_ends_at).getTime();
  const diffMs = Math.max(0, trialEndMs - nowMs);
  const trialDaysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const trialMinutesLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60)));

  if (shop.grace_until && nowMs <= new Date(shop.grace_until).getTime()) {
    return { isWritable: true, trialDaysLeft, trialMinutesLeft };
  }

  if (shop.subscription_status === "trialing") {
    return { isWritable: nowMs <= trialEndMs, trialDaysLeft, trialMinutesLeft };
  }

  if (shop.subscription_status === "active") {
    if (!shop.current_period_end) return { isWritable: true, trialDaysLeft, trialMinutesLeft };
    const graceWindowMs = new Date(shop.current_period_end).getTime() + 2 * 24 * 60 * 60 * 1000;
    return { isWritable: nowMs <= graceWindowMs, trialDaysLeft, trialMinutesLeft };
  }

  return { isWritable: false, trialDaysLeft, trialMinutesLeft };
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback RFC4122-like v4 UUID for older Android WebViews
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function daysUntilExpiry(expiryDate: string | null, now: Date = new Date()): number | null {
  if (!expiryDate) return null;
  const target = new Date(`${expiryDate}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isEnvConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      !url.includes("YOUR_PROJECT_REF") &&
      !key.includes("YOUR_SUPABASE_ANON_KEY") &&
      !key.includes("PASTE_YOUR_")
  );
}

