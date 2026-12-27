import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { calcWeightedAvgCost } from "@/lib/money";
import { createBillSchema, stockOutSchema } from "@/lib/validation/phase2-to-5";

describe("Multi-price batch weighted average cost", () => {
  it("computes exact weighted average cost across two different purchase lots", () => {
    // 10 kg bought at ₹48 + 20 kg bought at ₹54 = (480 + 1080) / 30 = ₹52.00/kg
    expect(
      calcWeightedAvgCost([
        { qty_remaining: 10, unit_cost: 48 },
        { qty_remaining: 20, unit_cost: 54 },
      ])
    ).toBe(52);
  });

  it("ignores empty batches and handles zero total quantity safely", () => {
    expect(
      calcWeightedAvgCost([
        { qty_remaining: 0, unit_cost: 40 },
        { qty_remaining: 5, unit_cost: 62.5 },
      ])
    ).toBe(62.5);
    expect(calcWeightedAvgCost([])).toBe(0);
  });
});

describe("Outgoing stock (walk-in / no smartphone) & batch bill validation", () => {
  const uuid = "11111111-1111-4111-8111-111111111111";

  it("validates walk-in stock out with specific batch & udhaar payment", () => {
    expect(
      stockOutSchema.safeParse({
        product_id: uuid,
        qty: 2.5,
        reason: "walk_in_sale",
        batch_id: uuid,
        unit_sell_price: 58,
        payment_mode: "udhaar",
        customer_id: uuid,
      }).success
    ).toBe(true);

    expect(
      stockOutSchema.safeParse({
        product_id: uuid,
        qty: 0,
        reason: "damaged",
        payment_mode: "none",
      }).success
    ).toBe(false);
  });

  it("accepts batch_id on counter bill items", () => {
    expect(
      createBillSchema.safeParse({
        shop_id: uuid,
        client_bill_id: uuid,
        payment_method: "cash",
        items: [{ product_id: uuid, batch_id: uuid, qty: 1.5, unit_sell_price: 65 }],
      }).success
    ).toBe(true);
  });
});

describe("Migration 0010 static checks", () => {
  it("defines batch_sell_price, record_stock_out, and FIFO bill auto-settlement", () => {
    const sql = fs.readFileSync(
      path.resolve("supabase/migrations/0010_outgoing_batches_customer_sync.sql"),
      "utf8"
    );
    expect(sql).toContain("batch_sell_price");
    expect(sql).toContain("create or replace function record_stock_out");
    expect(sql).toContain("bills_settled");
    expect(sql).toContain("v_blended_cost");
  });
});
