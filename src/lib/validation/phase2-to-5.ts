import { z } from "zod";
import { indianPhoneSchema } from "@/lib/validation/schemas";

export const billItemSchema = z.object({
  product_id: z.string().uuid("Invalid product"),
  batch_id: z.string().uuid().optional().nullable(),
  qty: z.coerce.number().positive("Quantity must be greater than 0").max(10000),
  unit_sell_price: z.coerce.number().min(0).max(1_000_000).optional(),
  update_product_price: z.boolean().optional(),
});

export const stockOutSchema = z.object({
  product_id: z.string().uuid("Select a valid product"),
  qty: z.coerce.number().positive("Quantity must be greater than 0").max(100000),
  reason: z.enum([
    "walk_in_sale",
    "damaged",
    "expired",
    "internal_use",
    "return_to_supplier",
    "other",
  ]),
  batch_id: z.string().uuid().optional().nullable().or(z.literal("")),
  unit_sell_price: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
  payment_mode: z.enum(["cash", "upi", "udhaar", "none"]).default("cash"),
  customer_id: z.string().uuid().optional().nullable().or(z.literal("")),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

export const createBillSchema = z.object({
  shop_id: z.string().uuid(),
  client_bill_id: z.string().uuid(),
  items: z.array(billItemSchema).min(1, "Add at least one item").max(200),
  payment_method: z.enum(["cash", "upi", "udhaar", "split"]),
  paid_amount: z.coerce.number().min(0).max(10_000_000).optional(),
  discount_amount: z.coerce.number().min(0).max(10_000_000).default(0),
  customer_id: z.string().uuid().optional().nullable(),
  offline_created: z.boolean().default(false),
  billed_at: z.string().datetime().optional(),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required").max(100),
  phone: indianPhoneSchema,
  address: z.string().trim().max(250).optional().or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
  credit_limit: z.coerce.number().min(0).max(10_000_000).optional().nullable(),
});

export const udhaarPaymentSchema = z.object({
  customer_id: z.string().uuid(),
  amount: z.coerce.number().positive("Amount must be greater than 0").max(10_000_000),
  payment_mode: z.enum(["cash", "upi"]),
  note: z.string().trim().max(200).optional().or(z.literal("")),
  client_entry_id: z.string().uuid().optional(),
});

export const publicOrderSchema = z.object({
  client_request_id: z.string().uuid(),
  customer_name: z.string().trim().min(2, "Enter your name").max(80),
  customer_phone: indianPhoneSchema,
  fulfillment_type: z.enum(["pickup", "delivery"]).default("pickup"),
  delivery_address: z.string().trim().max(300).optional().or(z.literal("")),
  payment_method: z.enum(["upi", "cash", "udhaar"]),
  customer_email: z.string().trim().email("Enter a valid email").max(160).optional().or(z.literal("")),
  note: z.string().trim().max(250).optional().or(z.literal("")),
  website: z.string().max(0).optional(), // Honeypot anti-bot field
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        qty: z.coerce.number().positive().max(500),
      })
    )
    .min(1, "Add at least one item to your cart")
    .max(50),
});

export const createIotDeviceSchema = z.object({
  label: z.string().trim().min(2, "Bin label is required").max(80),
  device_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9_-]{3,31}$/, "Use 4-32 uppercase letters, digits, - or _"),
  product_id: z.string().uuid().optional().nullable().or(z.literal("")),
  tare_weight_kg: z.coerce.number().min(0).max(1000).default(0),
  max_capacity_kg: z.coerce.number().positive().max(2000).optional().nullable(),
  low_weight_threshold_kg: z.coerce.number().min(0).max(1000).default(5),
  calibration_factor: z.coerce.number().refine((v) => v !== 0).default(1),
});

export const iotIngestSchema = z.object({
  device_code: z.string().trim().min(4).max(32),
  gross_weight_kg: z.coerce.number().min(0).max(2000),
  rssi: z.coerce.number().int().min(-130).max(20).optional(),
});

