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

/**
 * Computes Weighted Average Cost (WAC) across active remaining batches of the
 * same product purchased at different prices.
 */
export function calcWeightedAvgCost(
  batches: Array<{ qty_remaining: number; unit_cost: number }>
): number {
  let totalQty = 0;
  let totalCost = 0;
  for (const b of batches) {
    const q = Math.max(0, Number(b.qty_remaining) || 0);
    const c = Math.max(0, Number(b.unit_cost) || 0);
    totalQty += q;
    totalCost += q * c;
  }
  if (totalQty <= 0) return 0;
  return roundMoney(totalCost / totalQty);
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

export const GST_RATES = [0, 5, 12, 18, 28] as const;

export interface GstProfitBreakdown {
  taxableAmount: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  lineTotal: number;
  lineCost: number;
  profitAmount: number;
}

/**
 * Mirrors Postgres `calc_gst_profit(...)`.
 * When `gstInclusive` is true (standard Indian MRP / kirana shelf prices),
 * GST is extracted out of the shelf price before calculating net profit.
 */
export function calcGstProfit(
  qty: number,
  unitSellPrice: number,
  unitBuyPrice: number,
  gstRate: number,
  gstInclusive = true
): GstProfitBreakdown {
  if (qty <= 0 || unitSellPrice < 0) {
    return {
      taxableAmount: 0,
      gstAmount: 0,
      cgst: 0,
      sgst: 0,
      lineTotal: 0,
      lineCost: 0,
      profitAmount: 0,
    };
  }
  const rate = Math.max(0, gstRate || 0);
  const raw = roundMoney(qty * unitSellPrice);
  const lineCost = roundMoney(qty * Math.max(0, unitBuyPrice || 0));

  let taxableAmount: number;
  let gstAmount: number;
  let lineTotal: number;

  if (gstInclusive) {
    lineTotal = raw;
    if (rate > 0) {
      taxableAmount = roundMoney(raw / (1 + rate / 100));
      gstAmount = roundMoney(lineTotal - taxableAmount);
    } else {
      taxableAmount = raw;
      gstAmount = 0;
    }
  } else {
    taxableAmount = raw;
    gstAmount = roundMoney((taxableAmount * rate) / 100);
    lineTotal = roundMoney(taxableAmount + gstAmount);
  }

  const cgst = roundMoney(gstAmount / 2);
  const sgst = roundMoney(gstAmount - cgst);
  const profitAmount = roundMoney(taxableAmount - lineCost);

  return { taxableAmount, gstAmount, cgst, sgst, lineTotal, lineCost, profitAmount };
}

export function formatQty(qty: number, unit?: string): string {
  const rounded = roundQty(qty);
  const str = Number.isInteger(rounded) ? String(rounded) : rounded.toString();
  return unit ? `${str} ${unit}` : str;
}

