import { roundMoney } from "@/lib/money";
import type { PaymentInitiationInput, PaymentInitiationResult, PaymentProvider } from "./types";

function sanitizeUpiName(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9 .]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50);
}

function sanitizeUpiNote(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

function sanitizeUpiRef(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9]/g, "")
    .trim()
    .slice(0, 35);
}

/**
 * Builds a standards-compliant NPCI UPI deep link (`upi://pay`).
 * Keeps literal `@` in `pa=` and `%20` for spaces (avoids `%40` / `+` rejections in GPay/PhonePe).
 * NOTE: Opening this link NEVER proves payment succeeded.
 */
export function buildUpiPayUri(params: {
  upiId: string;
  payeeName: string;
  amount?: number;
  orderRef?: string;
  note?: string;
}): string {
  const cleanPa = params.upiId.trim().replace(/\s+/g, "");
  const cleanPn = encodeURIComponent(sanitizeUpiName(params.payeeName) || "Retail Shop");
  const parts = [`pa=${cleanPa}`, `pn=${cleanPn}`, "cu=INR"];

  if (params.amount !== undefined && params.amount > 0) {
    parts.splice(2, 0, `am=${roundMoney(params.amount).toFixed(2)}`);
  }
  if (params.orderRef) {
    const cleanTr = sanitizeUpiRef(params.orderRef);
    if (cleanTr) parts.push(`tr=${cleanTr}`);
  }
  if (params.note || params.orderRef) {
    const cleanTn = sanitizeUpiNote(params.note || `Order ${params.orderRef}`);
    if (cleanTn) parts.push(`tn=${encodeURIComponent(cleanTn)}`);
  }

  return `upi://pay?${parts.join("&")}`;
}

export const manualUpiProvider: PaymentProvider = {
  name: "manual_upi",
  autoVerifiable: false,
  initiate(input: PaymentInitiationInput): PaymentInitiationResult {
    const upiId = input.upiId?.trim();
    const payeeName = input.upiPayeeName?.trim() || input.shopName;
    const upiUri = upiId
      ? buildUpiPayUri({
          upiId,
          payeeName,
          amount: input.amount,
          orderRef: input.orderNumber,
          note: `${input.shopName} ${input.orderNumber}`,
        })
      : undefined;

    return {
      provider: "manual_upi",
      method: "upi",
      autoVerifiable: false,
      isPaid: false,
      upiUri,
      upiId: upiId || undefined,
      note: "Pay using any UPI app, or scan the QR / copy the UPI ID. The shop owner will confirm receipt.",
    };
  },
};
