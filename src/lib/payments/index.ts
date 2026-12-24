import { manualUpiProvider, buildUpiPayUri } from "./manual-upi";
import { cashProvider } from "./cash";
import type { PaymentProvider } from "./types";

const providers: Record<string, PaymentProvider> = {
  manual_upi: manualUpiProvider,
  upi: manualUpiProvider,
  cash: cashProvider,
};

export function getPaymentProvider(name: string): PaymentProvider {
  return providers[name] ?? cashProvider;
}

/** Register future webhook-verified gateways (e.g. razorpay_pg, phonepe) here. */
export function registerPaymentProvider(provider: PaymentProvider): void {
  providers[provider.name] = provider;
}

export { buildUpiPayUri, manualUpiProvider, cashProvider };
export type { PaymentProvider, PaymentInitiationInput, PaymentInitiationResult } from "./types";

