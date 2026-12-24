import { roundMoney } from "@/lib/money";
import type { PaymentInitiationInput, PaymentInitiationResult, PaymentProvider } from "./types";

/**
 * Builds a standards-compliant NPCI UPI deep link (`upi://pay`).
 * NOTE: Opening this link NEVER proves payment succeeded.
 */
export function buildUpiPayUri(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  orderRef: string;
  note?: string;
}): string {
  const cleanAmount = roundMoney(params.amount).toFixed(2);
  const query = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.payeeName.trim().slice(0, 60),
    am: cleanAmount,
    cu: "INR",
    tr: params.orderRef.trim().slice(0, 35),
    tn: (params.note || `Order ${params.orderRef}`).slice(0, 50),
  });
  return `upi://pay?${query.toString()}`;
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

