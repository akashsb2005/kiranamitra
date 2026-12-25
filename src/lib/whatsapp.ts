import { normalizeIndianPhone } from "@/lib/utils";
import { formatINR } from "@/lib/money";
import type { Locale } from "@/types/database";

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizeIndianPhone(phone);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
}

export function buildUdhaarReminderMessage(params: {
  locale: Locale;
  customerName: string;
  shopName: string;
  balance: number;
  upiId?: string | null;
}): string {
  const amt = formatINR(params.balance);
  if (params.locale === "kn") {
    const upiLine = params.upiId ? `\nUPI ID: ${params.upiId}` : "";
    return `ನಮಸ್ಕಾರ ${params.customerName},\n${params.shopName} ಅಂಗಡಿಯಲ್ಲಿ ನಿಮ್ಮ ಬಾಕಿ ಉಧಾರ್ ಮೊತ್ತ ${amt}.${upiLine}\nದಯವಿಟ್ಟು ಅನುಕೂಲವಾದಾಗ ಪಾವತಿಸಿ. ಧನ್ಯವಾದಗಳು!`;
  }
  const upiLine = params.upiId ? `\nUPI ID: ${params.upiId}` : "";
  return `Namaste ${params.customerName},\nThis is a friendly reminder from ${params.shopName} that your pending udhaar balance is ${amt}.${upiLine}\nPlease pay at your convenience. Thank you!`;
}

export function buildBillReceiptMessage(params: {
  shopName: string;
  billNumber: string;
  totalAmount: number;
  paidAmount: number;
  udhaarAmount: number;
  items: Array<{ name: string; qty: number; unit: string; lineTotal: number }>;
}): string {
  const lines = params.items.map(
    (item) => `• ${item.name} (${item.qty} ${item.unit}) - ${formatINR(item.lineTotal)}`
  );
  const udhaarLine =
    params.udhaarAmount > 0 ? `\nUdhaar added: ${formatINR(params.udhaarAmount)}` : "";
  return `*${params.shopName}*\nBill: ${params.billNumber}\n\n${lines.join("\n")}\n\nTotal: *${formatINR(params.totalAmount)}*\nPaid: ${formatINR(params.paidAmount)}${udhaarLine}\nThank you for shopping with us!`;
}

export function buildOrderStatusMessage(params: {
  shopName: string;
  customerName: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  trackingUrl: string;
}): string {
  const statusLine =
    params.status === "ready"
      ? "is *READY* for pickup/delivery!"
      : params.status === "accepted"
      ? "has been *ACCEPTED* and is being packed."
      : params.status === "completed"
      ? "is *COMPLETED*. Thank you for shopping with us!"
      : params.status === "rejected"
      ? "could not be accepted at this time."
      : `status is now *${params.status.toUpperCase()}*.`;

  const payLine =
    params.paymentStatus === "paid"
      ? "\nPayment: *Confirmed*"
      : `\nAmount: ${formatINR(params.totalAmount)} (${params.paymentStatus})`;

  return `Namaste ${params.customerName},\nYour order *${params.orderNumber}* at ${params.shopName} ${statusLine}${payLine}\n\nTrack live: ${params.trackingUrl}`;
}

