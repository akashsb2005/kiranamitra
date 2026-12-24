import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  calcLineTotal,
  calcProfitMarginPercent,
  formatINR,
  isLowStock,
  roundMoney,
  roundQty,
  weightFromAmount,
} from "@/lib/money";
import {
  computeShopWritability,
  isValidIndianPhone,
  normalizeIndianPhone,
  slugify,
} from "@/lib/utils";
import {
  productSchema,
  shopOnboardingSchema,
  stockAdjustSchema,
  stockInSchema,
} from "@/lib/validation/schemas";
import { translate } from "@/lib/i18n";
import en from "@/lib/i18n/messages/en.json";
import kn from "@/lib/i18n/messages/kn.json";

function flattenKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe("money & weight math", () => {
  it("rounds floating point drift cleanly", () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundQty(0.1 + 0.2)).toBe(0.3);
  });

  it("calculates loose-weight line totals accurately", () => {
    expect(calcLineTotal(0.25, 68)).toBe(17);
    expect(calcLineTotal(1.375, 44)).toBe(60.5);
    expect(calcLineTotal(0, 100)).toBe(0);
    expect(calcLineTotal(-1, 100)).toBe(0);
  });

  it("calculates weight from rupee amount to nearest gram", () => {
    expect(weightFromAmount(50, 44)).toBe(1.136);
    expect(weightFromAmount(25, 100)).toBe(0.25);
    expect(weightFromAmount(50, 0)).toBe(0);
  });

  it("calculates profit margin and low stock flag", () => {
    expect(calcProfitMarginPercent(40, 50)).toBe(20);
    expect(calcProfitMarginPercent(50, 0)).toBe(0);
    expect(isLowStock(5, 5)).toBe(true);
    expect(isLowStock(4.99, 5)).toBe(true);
    expect(isLowStock(6, 5)).toBe(false);
    expect(formatINR(299)).toContain("299");
  });
});

describe("phone & slug helpers", () => {
  it("normalizes and validates Indian mobile numbers", () => {
    expect(normalizeIndianPhone("+91 98450-12345")).toBe("9845012345");
    expect(normalizeIndianPhone("09845012345")).toBe("9845012345");
    expect(isValidIndianPhone("9845012345")).toBe(true);
    expect(isValidIndianPhone("5845012345")).toBe(false);
    expect(isValidIndianPhone("12345")).toBe(false);
  });

  it("creates URL-safe shop slugs", () => {
    expect(slugify("Sri Lakshmi Provision Store!")).toBe("sri-lakshmi-provision-store");
    expect(slugify("  A & B  Kirana  ")).toBe("a-b-kirana");
  });
});

describe("subscription writability guard", () => {
  const now = new Date("2026-12-24T12:00:00Z");

  it("allows writes during active 14-day trial", () => {
    const res = computeShopWritability(
      {
        is_active: true,
        subscription_status: "trialing",
        trial_ends_at: "2027-01-02T12:00:00Z",
        current_period_end: null,
        grace_until: null,
      },
      now
    );
    expect(res.isWritable).toBe(true);
    expect(res.trialDaysLeft).toBe(9);
  });

  it("switches to read-only after trial expires", () => {
    const res = computeShopWritability(
      {
        is_active: true,
        subscription_status: "trialing",
        trial_ends_at: "2026-12-20T12:00:00Z",
        current_period_end: null,
        grace_until: null,
      },
      now
    );
    expect(res.isWritable).toBe(false);
    expect(res.trialDaysLeft).toBe(0);
  });

  it("enforces read-only on halted/cancelled/past_due unless grace_until applies", () => {
    expect(
      computeShopWritability(
        {
          is_active: true,
          subscription_status: "halted",
          trial_ends_at: "2026-12-01T00:00:00Z",
          current_period_end: "2026-12-20T00:00:00Z",
          grace_until: null,
        },
        now
      ).isWritable
    ).toBe(false);

    expect(
      computeShopWritability(
        {
          is_active: true,
          subscription_status: "past_due",
          trial_ends_at: "2026-12-01T00:00:00Z",
          current_period_end: "2026-12-20T00:00:00Z",
          grace_until: "2026-12-26T00:00:00Z",
        },
        now
      ).isWritable
    ).toBe(true);
  });
});

describe("Zod validation schemas", () => {
  it("validates onboarding payload", () => {
    const ok = shopOnboardingSchema.safeParse({
      name: "Sri Lakshmi Store",
      slug: "sri-lakshmi-store",
      phone: "+91 9845012345",
      default_locale: "kn",
      upi_id: "lakshmi@okaxis",
    });
    expect(ok.success).toBe(true);

    const bad = shopOnboardingSchema.safeParse({
      name: "X",
      slug: "BAD SLUG!",
      phone: "1234",
      default_locale: "en",
    });
    expect(bad.success).toBe(false);
  });

  it("validates products & rejects negative prices", () => {
    expect(
      productSchema.safeParse({
        name: "Toor Dal",
        unit: "kg",
        allow_loose_weight: true,
        buy_price: 110,
        sell_price: 135,
        stock_qty: 25.5,
        low_stock_level: 5,
      }).success
    ).toBe(true);

    expect(
      productSchema.safeParse({
        name: "Toor Dal",
        unit: "kg",
        buy_price: -10,
        sell_price: 135,
      }).success
    ).toBe(false);
  });

  it("validates stock-in & stock adjustment", () => {
    const validUuid = "11111111-1111-4111-8111-111111111111";
    expect(
      stockInSchema.safeParse({
        product_id: validUuid,
        qty: 10,
        unit_cost: 42.5,
        expiry_date: "2027-06-30",
      }).success
    ).toBe(true);

    expect(
      stockInSchema.safeParse({
        product_id: validUuid,
        qty: 0,
        unit_cost: 42.5,
      }).success
    ).toBe(false);

    expect(
      stockAdjustSchema.safeParse({
        product_id: validUuid,
        qty_change: 0,
      }).success
    ).toBe(false);
  });
});

describe("i18n parity & interpolation", () => {
  it("keeps English and Kannada dictionaries in exact key parity", () => {
    expect(flattenKeys(kn)).toEqual(flattenKeys(en));
  });

  it("interpolates template params in both languages", () => {
    expect(translate("en", "dashboard.trialLeft", { days: 12 })).toContain("12");
    expect(translate("kn", "dashboard.trialLeft", { days: 12 })).toContain("12");
  });
});

describe("SQL migrations static security checks", () => {
  it("enables RLS on every tenant table and hides buy_price from public catalog view", () => {
    const schemaSql = fs.readFileSync(
      path.resolve("supabase/migrations/0001_initial_schema.sql"),
      "utf8"
    );
    const rlsSql = fs.readFileSync(
      path.resolve("supabase/migrations/0002_rls_and_helpers.sql"),
      "utf8"
    );

    const viewMatch = schemaSql.match(/create or replace view public_shop_catalog as[\s\S]+?;/i);
    expect(viewMatch).not.toBeNull();
    expect(viewMatch![0]).not.toContain("buy_price");
    expect(viewMatch![0]).not.toMatch(/,\s*p\.stock_qty\b/);

    const requiredRlsTables = [
      "profiles",
      "shops",
      "shop_members",
      "categories",
      "suppliers",
      "products",
      "stock_batches",
      "stock_movements",
      "customers",
      "orders",
      "bills",
      "payment_transactions",
      "udhaar_ledger",
      "subscription_events",
      "iot_devices",
      "iot_readings",
      "alerts",
      "rate_limits",
      "audit_logs",
    ];

    for (const table of requiredRlsTables) {
      expect(rlsSql).toContain(`alter table ${table} enable row level security;`);
    }
    expect(rlsSql).toContain("shop_is_writable");
  });
});

