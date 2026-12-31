import { z } from "zod";
import { isValidIndianPhone, normalizeIndianPhone } from "@/lib/utils";

export const PRODUCT_UNITS = [
  "pcs",
  "kg",
  "g",
  "l",
  "ml",
  "pack",
  "dozen",
  "box",
  "carton",
  "bag",
  "sack",
  "quintal",
  "tin",
  "jar",
  "bottle",
  "bundle",
  "ream",
  "set",
  "pair",
  "meter",
  "ft",
] as const;

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform(normalizeIndianPhone)
  .refine(isValidIndianPhone, {
    message: "Enter a valid 10-digit Indian mobile number",
  });

export const shopOnboardingSchema = z.object({
  name: z.string().trim().min(2, "Shop name must be at least 2 characters").max(80),
  name_local: z.string().trim().max(80).optional().or(z.literal("")),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9][a-z0-9-]{2,48}[a-z0-9]$/,
      "Shop link must be 4-50 lowercase letters, numbers, or hyphens"
    ),
  phone: indianPhoneSchema,
  default_locale: z.enum(["en", "kn"]).default("en"),
  business_type: z.string().trim().max(50).default("grocery"),
  business_type_label: z.string().trim().max(60).optional().or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Pincode must be 6 digits")
    .optional()
    .or(z.literal("")),
  upi_id: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/, "Enter a valid UPI ID (e.g. shop@okaxis)")
    .optional()
    .or(z.literal("")),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(60),
  name_local: z.string().trim().max(60).optional().or(z.literal("")),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required").max(100),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || isValidIndianPhone(v), {
      message: "Enter a valid 10-digit mobile number",
    }),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(1, "Product name is required").max(120),
    name_local: z.string().trim().max(120).optional().or(z.literal("")),
    category_id: z.string().uuid().optional().nullable().or(z.literal("")),
    barcode: z.string().trim().max(64).optional().or(z.literal("")),
    brand: z.string().trim().max(80).optional().or(z.literal("")),
    hsn_code: z.string().trim().max(24).optional().or(z.literal("")),
    unit: z.enum(PRODUCT_UNITS).default("pcs"),
    allow_loose_weight: z.boolean().default(false),
    buy_price: z.coerce.number().min(0, "Buy price cannot be negative").max(1_000_000),
    sell_price: z.coerce.number().min(0, "Sell price cannot be negative").max(1_000_000),
    gst_rate: z.coerce.number().min(0).max(28).default(0),
    mrp: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
    stock_qty: z.coerce.number().min(-100000).max(1_000_000).default(0),
    low_stock_level: z.coerce.number().min(0).max(1_000_000).default(5),
    image_url: z.string().url().optional().nullable().or(z.literal("")),
    show_in_catalog: z.boolean().default(true),
    is_active: z.boolean().default(true),
  })
  .refine((data) => data.mrp === null || data.mrp === undefined || data.mrp >= 0, {
    message: "MRP cannot be negative",
    path: ["mrp"],
  });

export const stockInSchema = z.object({
  product_id: z.string().uuid("Select a valid product"),
  supplier_id: z.string().uuid().optional().nullable().or(z.literal("")),
  qty: z.coerce.number().positive("Quantity must be greater than 0").max(1_000_000),
  unit_cost: z.coerce.number().min(0, "Cost cannot be negative").max(1_000_000),
  sell_price: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
  gst_rate: z.coerce.number().min(0).max(28).optional().nullable(),
  batch_no: z.string().trim().max(64).optional().or(z.literal("")),
  batch_label: z.string().trim().max(80).optional().or(z.literal("")),
  expiry_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
    .optional()
    .or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
  update_buy_price: z.boolean().default(true),
  client_request_id: z.string().uuid().optional(),
});

export const stockAdjustSchema = z.object({
  product_id: z.string().uuid("Select a valid product"),
  qty_change: z.coerce
    .number()
    .refine((v) => v !== 0, "Adjustment cannot be zero")
    .refine((v) => Math.abs(v) <= 1_000_000, "Adjustment out of range"),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

