import crypto from "node:crypto";
import { cookies } from "next/headers";

const SESSION_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

function getSigningSecret(): string {
  const secret =
    process.env.CUSTOMER_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.CRON_SECRET;
  if (!secret) {
    throw new Error("Missing server signing secret for customer sessions.");
  }
  return secret;
}

export function getCustomerCookieName(shopSlug: string): string {
  const safe = shopSlug.toLowerCase().replace(/[^a-z0-9]/g, "_");
  return `kirana_cust_${safe}`;
}

export function hashCustomerPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyCustomerPassword(password: string, stored: string | null): boolean {
  if (!stored || !stored.startsWith("scrypt:")) return false;
  const parts = stored.split(":");
  if (parts.length !== 3) return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const actual = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(hexHash, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function buildBaseUsername(name: string, phone: string): string {
  const cleanName = name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12) || "cust";
  const digits = phone.replace(/\D/g, "");
  const suffix = digits.slice(-4) || "1001";
  return `${cleanName}_${suffix}`;
}

export interface CustomerSessionPayload {
  customerId: string;
  shopId: string;
  shopSlug: string;
  exp: number;
}

export function signCustomerSession(payload: Omit<CustomerSessionPayload, "exp">): string {
  const full: CustomerSessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  };
  const data = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifyCustomerSession(
  token: string | undefined,
  expectedShopSlug: string
): CustomerSessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  try {
    const expectedSig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(data)
      .digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as CustomerSessionPayload;
    if (!payload.customerId || !payload.shopId || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (payload.shopSlug.toLowerCase() !== expectedShopSlug.toLowerCase()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getCustomerSessionFromCookies(
  shopSlug: string
): Promise<CustomerSessionPayload | null> {
  const store = await cookies();
  const token = store.get(getCustomerCookieName(shopSlug))?.value;
  return verifyCustomerSession(token, shopSlug);
}

export const CUSTOMER_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
  secure: process.env.NODE_ENV === "production",
};
