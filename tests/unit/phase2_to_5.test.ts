import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { buildUpiPayUri, cashProvider, manualUpiProvider } from "@/lib/payments";
import {
  buildBillReceiptMessage,
  buildOrderStatusMessage,
  buildUdhaarReminderMessage,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";
import {
  mapRazorpayEventToStatus,
  verifyRazorpayWebhookSignature,
} from "@/lib/razorpay";
import {
  computeNetWeightKg,
  generateDeviceSecret,
  hashDeviceSecret,
  verifyBrokerHmac,
  verifyDeviceSecret,
} from "@/lib/iot/auth";
import {
  createBillSchema,
  createIotDeviceSchema,
  iotIngestSchema,
  publicOrderSchema,
  udhaarPaymentSchema,
} from "@/lib/validation/phase2-to-5";

describe("Phase 2: Billing & Udhaar validation + WhatsApp", () => {
  const validShop = "11111111-1111-4111-8111-111111111111";
  const validProd = "22222222-2222-4222-8222-222222222222";
  const validClientBill = "33333333-3333-4333-8333-333333333333";

  it("validates counter bill payloads & rejects empty bills", () => {
    expect(
      createBillSchema.safeParse({
        shop_id: validShop,
        client_bill_id: validClientBill,
        items: [{ product_id: validProd, qty: 1.25 }],
        payment_method: "cash",
        discount_amount: 5,
      }).success
    ).toBe(true);

    expect(
      createBillSchema.safeParse({
        shop_id: validShop,
        client_bill_id: validClientBill,
        items: [],
        payment_method: "cash",
      }).success
    ).toBe(false);
  });

  it("validates udhaar part payments", () => {
    expect(
      udhaarPaymentSchema.safeParse({
        customer_id: validProd,
        amount: 250,
        payment_mode: "upi",
      }).success
    ).toBe(true);

    expect(
      udhaarPaymentSchema.safeParse({
        customer_id: validProd,
        amount: 0,
        payment_mode: "cash",
      }).success
    ).toBe(false);
  });

  it("builds localized EN & KN WhatsApp reminder links and bill summaries", () => {
    const enMsg = buildUdhaarReminderMessage({
      locale: "en",
      customerName: "Ramesh",
      shopName: "Sri Lakshmi Store",
      balance: 450,
      upiId: "lakshmi@okaxis",
    });
    expect(enMsg).toContain("Ramesh");
    expect(enMsg).toContain("450");
    expect(enMsg).toContain("lakshmi@okaxis");

    const knMsg = buildUdhaarReminderMessage({
      locale: "kn",
      customerName: "ರಮೇಶ್",
      shopName: "ಶ್ರೀ ಲಕ್ಷ್ಮಿ ಸ್ಟೋರ್",
      balance: 450,
    });
    expect(knMsg).toContain("ರಮೇಶ್");
    expect(buildWhatsAppUrl("+91 98450-12345", enMsg)).toMatch(
      /^https:\/\/wa\.me\/919845012345\?text=/
    );

    const receiptMsg = buildBillReceiptMessage({
      shopName: "Sri Lakshmi",
      billNumber: "BILL-00012",
      totalAmount: 120,
      paidAmount: 100,
      udhaarAmount: 20,
      items: [{ name: "Sugar", qty: 2, unit: "kg", lineTotal: 90 }],
    });
    expect(receiptMsg).toContain("BILL-00012");
    expect(receiptMsg).toContain("Udhaar added");

    const statusMsg = buildOrderStatusMessage({
      shopName: "Sri Lakshmi Store",
      customerName: "Ramesh",
      orderNumber: "ORD-0042",
      status: "ready",
      paymentStatus: "paid",
      totalAmount: 149.5,
      trackingUrl: "https://example.in/s/sri-lakshmi/order/abc",
    });
    expect(statusMsg).toContain("ORD-0042");
    expect(statusMsg).toContain("READY");
    expect(statusMsg).toContain("Confirmed");
    expect(statusMsg).toContain("https://example.in/s/sri-lakshmi/order/abc");
  });
});

describe("Phase 3: Public QR Orders & Modular Payments", () => {
  it("builds standards-compliant upi://pay URIs and never auto-marks paid", () => {
    const uri = buildUpiPayUri({
      upiId: "lakshmistore@okaxis",
      payeeName: "Sri Lakshmi Store",
      amount: 149.5,
      orderRef: "ORD-0042",
    });
    expect(uri.startsWith("upi://pay?")).toBe(true);
    expect(uri).toContain("pa=lakshmistore%40okaxis");
    expect(uri).toContain("am=149.50");
    expect(uri).toContain("cu=INR");
    expect(uri).toContain("tr=ORD-0042");

    const upiInit = manualUpiProvider.initiate({
      orderNumber: "ORD-0042",
      amount: 149.5,
      shopName: "Sri Lakshmi Store",
      upiId: "lakshmistore@okaxis",
    });
    expect(upiInit.isPaid).toBe(false);
    expect(upiInit.autoVerifiable).toBe(false);

    const cashInit = cashProvider.initiate({
      orderNumber: "ORD-0043",
      amount: 80,
      shopName: "Sri Lakshmi Store",
    });
    expect(cashInit.isPaid).toBe(false);
    expect(cashInit.method).toBe("cash");
  });

  it("validates public order payload & triggers honeypot rejection", () => {
    const base = {
      client_request_id: "33333333-3333-4333-8333-333333333333",
      customer_name: "Kiran",
      customer_phone: "9845012345",
      fulfillment_type: "pickup",
      payment_method: "upi",
      items: [{ product_id: "22222222-2222-4222-8222-222222222222", qty: 1 }],
    };
    expect(publicOrderSchema.safeParse({ ...base, website: "" }).success).toBe(true);
    expect(publicOrderSchema.safeParse({ ...base, website: "spam.bot" }).success).toBe(false);
  });
});

describe("Phase 4: Razorpay Subscription Webhooks", () => {
  it("verifies HMAC-SHA256 signatures strictly & rejects tampered bodies", () => {
    const secret = "whsec_test_secret_123";
    const body = JSON.stringify({ event: "subscription.charged" });
    const goodSig = crypto.createHmac("sha256", secret).update(body).digest("hex");

    expect(verifyRazorpayWebhookSignature(body, goodSig, secret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(body + " ", goodSig, secret)).toBe(false);
    expect(verifyRazorpayWebhookSignature(body, "bad_sig", secret)).toBe(false);
    expect(verifyRazorpayWebhookSignature(body, null, secret)).toBe(false);
  });

  it("maps Razorpay events to internal subscription statuses", () => {
    expect(mapRazorpayEventToStatus("subscription.activated")).toBe("active");
    expect(mapRazorpayEventToStatus("subscription.charged")).toBe("active");
    expect(mapRazorpayEventToStatus("subscription.pending")).toBe("past_due");
    expect(mapRazorpayEventToStatus("payment.failed")).toBe("past_due");
    expect(mapRazorpayEventToStatus("subscription.halted")).toBe("halted");
    expect(mapRazorpayEventToStatus("subscription.cancelled")).toBe("cancelled");
    expect(mapRazorpayEventToStatus("unknown.event")).toBeNull();
  });
});

describe("Phase 5: IoT Device Auth & Net Weight Math", () => {
  it("hashes and verifies per-device secrets with timing-safe equality", () => {
    const secret = generateDeviceSecret();
    expect(secret.startsWith("km_")).toBe(true);
    const hash = hashDeviceSecret(secret);
    expect(hash).not.toContain(secret);
    expect(verifyDeviceSecret(secret, hash)).toBe(true);
    expect(verifyDeviceSecret("km_wrong_token", hash)).toBe(false);
  });

  it("verifies MQTT bridge HMAC signatures", () => {
    const secret = "iot_hmac_secret";
    const payload = JSON.stringify({ device_code: "BIN-RICE-01", gross_weight_kg: 12.4 });
    const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
    expect(verifyBrokerHmac(payload, sig, secret)).toBe(true);
    expect(verifyBrokerHmac(payload, "deadbeef", secret)).toBe(false);
  });

  it("computes clamped net weight & validates device/telemetry schemas", () => {
    expect(computeNetWeightKg(14.375, 1.2)).toBe(13.175);
    expect(computeNetWeightKg(0.8, 1.2)).toBe(0);

    expect(
      createIotDeviceSchema.safeParse({
        label: "Rice Bin",
        device_code: "BIN-RICE-01",
        tare_weight_kg: 1,
        low_weight_threshold_kg: 5,
      }).success
    ).toBe(true);

    expect(
      iotIngestSchema.safeParse({
        device_code: "BIN-RICE-01",
        gross_weight_kg: 12.5,
        rssi: -64,
      }).success
    ).toBe(true);
  });
});

describe("Security check: migrations 0005-0007 present and revoke public execute on internal RPCs", () => {
  it("protects place_customer_order and ingest_iot_weight from anon/authenticated", () => {
    const ordSql = fs.readFileSync(
      path.resolve("supabase/migrations/0006_orders_payments_rpcs.sql"),
      "utf8"
    );
    const iotSql = fs.readFileSync(
      path.resolve("supabase/migrations/0007_iot_rpcs.sql"),
      "utf8"
    );
    expect(ordSql).toContain("from public, anon, authenticated");
    expect(iotSql).toContain("from public, anon, authenticated");
    expect(fs.existsSync(path.resolve("iot/firmware/kirana_bin_scale.ino"))).toBe(true);
    expect(fs.existsSync(path.resolve("iot/simulator/simulate.mjs"))).toBe(true);
    expect(fs.existsSync(path.resolve("iot/WIRING.md"))).toBe(true);
  });
});

