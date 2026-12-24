import type { PaymentInitiationInput, PaymentInitiationResult, PaymentProvider } from "./types";

export const cashProvider: PaymentProvider = {
  name: "cash",
  autoVerifiable: false,
  initiate(_input: PaymentInitiationInput): PaymentInitiationResult {
    return {
      provider: "cash",
      method: "cash",
      autoVerifiable: false,
      isPaid: false,
      note: "Pay cash at the counter / on delivery. Order stays unpaid until the owner marks it received.",
    };
  },
};

