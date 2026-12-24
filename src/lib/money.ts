/**
 * Safe currency & weight arithmetic helpers for kirana billing and stock.
 * Avoids floating-point drift by rounding via integer paisa / milligrams.
 */

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundQty(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function toPaisa(rupees: number): number {
  return Math.round((rupees + Number.EPSILON) * 100);
}

export function fromPaisa(paisa: number): number {
  return Math.round(paisa) / 100;
}

export function calcLineTotal(qty: number, unitPrice: number): number {
  if (qty <= 0 || unitPrice < 0) return 0;
  return roundMoney(qty * unitPrice);
}

/**
 * Given a rupee amount a customer wants to buy (e.g. ₹50 of sugar at ₹44/kg),
 * returns the exact quantity (rounded to 3 decimals, i.e. nearest gram).
 */
export function weightFromAmount(amountRupees: number, pricePerUnit: number): number {
  if (amountRupees <= 0 || pricePerUnit <= 0) return 0;
  return roundQty(amountRupees / pricePerUnit);
}

export function calcProfitMarginPercent(buyPrice: number, sellPrice: number): number {
  if (sellPrice <= 0) return 0;
  return roundMoney(((sellPrice - buyPrice) / sellPrice) * 100);
}

export function isLowStock(stockQty: number, lowStockLevel: number): boolean {
  return stockQty <= lowStockLevel;
}

export function formatINR(amount: number, showDecimals = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? (Number.isInteger(safe) ? 0 : 2) : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatQty(qty: number, unit?: string): string {
  const rounded = roundQty(qty);
  const str = Number.isInteger(rounded) ? String(rounded) : rounded.toString();
  return unit ? `${str} ${unit}` : str;
}

