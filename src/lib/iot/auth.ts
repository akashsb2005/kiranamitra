import crypto from "node:crypto";

/** Generates a random per-device secret token (returned ONCE at provisioning). */
export function generateDeviceSecret(): string {
  return `km_${crypto.randomBytes(24).toString("hex")}`;
}

/** Computes SHA-256 hex hash for storing in iot_devices.device_secret_hash. */
export function hashDeviceSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret, "utf8").digest("hex");
}

/** Timing-safe verification of a presented device token against its stored hash. */
export function verifyDeviceSecret(presentedSecret: string, storedHash: string): boolean {
  if (!presentedSecret || !storedHash) return false;
  const actual = Buffer.from(hashDeviceSecret(presentedSecret), "utf8");
  const expected = Buffer.from(storedHash, "utf8");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

/** Optional HMAC verification for broker-to-server webhook relays. */
export function verifyBrokerHmac(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/** Computes net weight rounded to nearest gram, clamped at >= 0. */
export function computeNetWeightKg(grossWeightKg: number, tareWeightKg: number): number {
  const net = grossWeightKg - tareWeightKg;
  return Math.max(0, Math.round((net + Number.EPSILON) * 1000) / 1000);
}

