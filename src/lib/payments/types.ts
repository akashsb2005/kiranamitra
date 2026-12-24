export interface PaymentInitiationInput {
  orderNumber: string;
  amount: number;
  shopName: string;
  upiId?: string | null;
  upiPayeeName?: string | null;
}

export interface PaymentInitiationResult {
  provider: string;
  method: "upi" | "cash";
  autoVerifiable: boolean;
  /** Always false for manual UPI/cash — owner confirms receipt manually. */
  isPaid: false;
  upiUri?: string;
  upiId?: string;
  note: string;
}

export interface WebhookVerifyResult {
  verified: boolean;
  orderNumber?: string;
  providerTxnId?: string;
  amount?: number;
  status?: "confirmed" | "failed" | "refunded";
  rawPayload?: Record<string, unknown>;
}

/**
 * Modular payment provider interface.
 * Phase 3 ships `manual_upi` and `cash`.
 * Plug in a gateway (Razorpay PG, PhonePe, Cashfree) later by implementing
 * verifyWebhook() without rewriting order/UI code.
 */
export interface PaymentProvider {
  readonly name: string;
  readonly autoVerifiable: boolean;
  initiate(input: PaymentInitiationInput): PaymentInitiationResult;
  verifyWebhook?(
    rawBody: string,
    headers: Headers
  ): Promise<WebhookVerifyResult>;
}

