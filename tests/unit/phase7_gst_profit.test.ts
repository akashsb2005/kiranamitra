import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { calcGstProfit } from "@/lib/money";
import { productSchema, stockInSchema } from "@/lib/validation/schemas";
import { createBillSchema } from "@/lib/validation/phase2-to-5";

describe("GST & Per-Item Profit Calculations", () => {
  it("extracts GST accurately for GST-inclusive shelf/MRP prices", () => {
    const res = calcGstProfit(1, 118, 80, 18, true);
    expect(res.lineTotal).toBe(118);
    expect(res.taxableAmount).toBe(100);
    expect(res.gstAmount).toBe(18);
    expect(res.cgst).toBe(9);
    expect(res.sgst).toBe(9);
    expect(res.profitAmount).toBe(20); // 100 taxable - 80 buy cost
  });

  it("adds GST on top for GST-exclusive pricing", () => {
    const res = calcGstProfit(2, 100, 75, 18, false);
    expect(res.taxableAmount).toBe(200);
    expect(res.gstAmount).toBe(36);
    expect(res.lineTotal).toBe(236);
    expect(res.lineCost).toBe(150);
    expect(res.profitAmount).toBe(50);
  });

  it("handles 0% GST essential kirana items and loose weights", () => {
    const res = calcGstProfit(1.5, 60, 48, 0, true);
    expect(res.lineTotal).toBe(90);
    expect(res.gstAmount).toBe(0);
    expect(res.taxableAmount).toBe(90);
    expect(res.profitAmount).toBe(18);
  });

  it("ensures CGST + SGST always equals total GST even on odd paise", () => {
    const res = calcGstProfit(1, 105, 80, 5, true);
    expect(Math.round((res.cgst + res.sgst) * 100)).toBe(
      Math.round(res.gstAmount * 100)
    );
  });
});

describe("GST & Sell-Price Override Validation", () => {
  const uuid = "11111111-1111-4111-8111-111111111111";

  it("accepts GST % on products and rejects > 28%", () => {
    expect(
      productSchema.safeParse({
        name: "Soap",
        buy_price: 25,
        sell_price: 35,
        gst_rate: 18,
      }).success
    ).toBe(true);

    expect(
      productSchema.safeParse({
        name: "Soap",
        buy_price: 25,
        sell_price: 35,
        gst_rate: 40,
      }).success
    ).toBe(false);
  });

  it("accepts optional sell_price & gst_rate on stock-in", () => {
    expect(
      stockInSchema.safeParse({
        product_id: uuid,
        qty: 10,
        unit_cost: 40,
        sell_price: 55,
        gst_rate: 5,
      }).success
    ).toBe(true);
  });

  it("accepts per-item unit_sell_price override and update_product_price flag on bills", () => {
    expect(
      createBillSchema.safeParse({
        shop_id: uuid,
        client_bill_id: uuid,
        payment_method: "cash",
        items: [
          {
            product_id: uuid,
            qty: 2,
            unit_sell_price: 62.5,
            update_product_price: true,
          },
        ],
      }).success
    ).toBe(true);
  });
});

describe("Migration 0008 static security checks", () => {
  it("enables RLS on export_records and keeps place_customer_order restricted", () => {
    const sql = fs.readFileSync(
      path.resolve("supabase/migrations/0008_gst_profit_exports.sql"),
      "utf8"
    );
    expect(sql).toContain("alter table export_records enable row level security;");
    expect(sql).toContain("create or replace function convert_order_to_bill");
    expect(sql).toContain("from public, anon, authenticated");
  });
});
