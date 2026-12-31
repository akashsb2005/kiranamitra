export type Locale = "en" | "kn";
export type ShopRole = "owner" | "staff";
export type ProductUnit =
  | "pcs"
  | "kg"
  | "g"
  | "l"
  | "ml"
  | "pack"
  | "dozen"
  | "box"
  | "carton"
  | "bag"
  | "sack"
  | "quintal"
  | "tin"
  | "jar"
  | "bottle"
  | "bundle"
  | "ream"
  | "set"
  | "pair"
  | "meter"
  | "ft";
export type StockMovementType =
  | "stock_in"
  | "sale"
  | "online_order"
  | "online_order_cancel"
  | "adjustment"
  | "return";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "halted"
  | "cancelled"
  | "expired";

export type AlertType =
  | "new_order"
  | "low_stock"
  | "iot_low_weight"
  | "expiring_soon"
  | "device_offline"
  | "subscription";

export type AlertSeverity = "info" | "warning" | "critical";

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  preferred_locale: Locale;
  is_platform_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface Shop {
  id: string;
  slug: string;
  name: string;
  name_local: string | null;
  phone: string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  gstin: string | null;
  upi_id: string | null;
  upi_payee_name: string | null;
  logo_url: string | null;
  default_locale: Locale;
  receipt_footer: string | null;
  accept_public_orders: boolean;
  allow_pickup: boolean;
  allow_delivery: boolean;
  allow_negative_stock: boolean;
  staff_can_confirm_payment: boolean;
  gst_inclusive?: boolean;
  business_type?: string | null;
  business_type_label?: string | null;
  theme_preset?: string | null;
  theme_bg_url?: string | null;
  subscription_status: SubscriptionStatus;
  trial_ends_at: string;
  current_period_end: string | null;
  grace_until: string | null;
  razorpay_customer_id: string | null;
  razorpay_subscription_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ShopMember {
  id: string;
  shop_id: string;
  user_id: string;
  role: ShopRole;
  is_active: boolean;
  invited_by: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  shop_id: string;
  name: string;
  name_local: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Supplier {
  id: string;
  shop_id: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  shop_id: string;
  category_id: string | null;
  name: string;
  name_local: string | null;
  barcode: string | null;
  brand?: string | null;
  hsn_code?: string | null;
  unit: ProductUnit;
  allow_loose_weight: boolean;
  buy_price: number;
  sell_price: number;
  gst_rate?: number;
  mrp: number | null;
  stock_qty: number;
  low_stock_level: number;
  image_url: string | null;
  show_in_catalog: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StockBatch {
  id: string;
  shop_id: string;
  product_id: string;
  supplier_id: string | null;
  batch_no: string | null;
  batch_label?: string | null;
  qty_received: number;
  qty_remaining: number;
  unit_cost: number;
  batch_sell_price?: number | null;
  expiry_date: string | null;
  notes: string | null;
  client_request_id: string | null;
  received_by: string | null;
  created_at: string;
  product?: Pick<Product, "id" | "name" | "name_local" | "unit" | "barcode">;
  supplier?: Pick<Supplier, "id" | "name">;
}

export interface StockMovement {
  id: string;
  shop_id: string;
  product_id: string;
  batch_id: string | null;
  movement_type: StockMovementType;
  qty_change: number;
  stock_after: number;
  unit_cost: number | null;
  ref_type: string | null;
  ref_id: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  product?: Pick<Product, "id" | "name" | "unit">;
}

export interface AlertRow {
  id: string;
  shop_id: string;
  alert_type: AlertType;
  severity: AlertSeverity;
  title_key: string;
  payload: Record<string, unknown>;
  ref_type: string | null;
  ref_id: string | null;
  is_read: boolean;
  resolved_at: string | null;
  created_at: string;
}

export interface ActiveShopContext {
  shop: Shop;
  role: ShopRole;
  isWritable: boolean;
  trialDaysLeft: number;
  trialMinutesLeft?: number;
  isPlatformAdmin: boolean;
  userId: string;
  userEmail: string | null;
  preferredLocale: Locale;
}

export type PaymentMethod = "cash" | "upi" | "udhaar" | "split";
export type OrderPaymentMethod = "upi" | "cash" | "udhaar";
export type PaymentStatus = "unpaid" | "awaiting_verification" | "partial" | "paid" | "refunded";
export type OrderStatus = "pending" | "accepted" | "ready" | "completed" | "rejected" | "cancelled";
export type FulfillmentType = "pickup" | "delivery";
export type BillStatus = "completed" | "voided";
export type UdhaarEntryType =
  | "debit_sale"
  | "credit_payment"
  | "adjustment_debit"
  | "adjustment_credit";

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  phone: string;
  username?: string | null;
  email?: string | null;
  registered_at?: string | null;
  address: string | null;
  notes: string | null;
  credit_limit: number | null;
  udhaar_balance: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Bill {
  id: string;
  shop_id: string;
  bill_number: string;
  client_bill_id: string;
  customer_id: string | null;
  order_id: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  subtotal: number;
  discount_amount: number;
  gst_total?: number;
  total_amount: number;
  paid_amount: number;
  udhaar_amount: number;
  previous_balance?: number;
  new_balance?: number;
  cost_total: number;
  profit_total?: number;
  status: BillStatus;
  offline_created: boolean;
  billed_at: string;
  synced_at: string;
  notes: string | null;
  created_by: string | null;
  bill_items?: BillItem[];
}

export interface BillItem {
  id: string;
  shop_id: string;
  bill_id: string;
  product_id: string | null;
  batch_id?: string | null;
  product_name_snapshot: string;
  unit_snapshot: ProductUnit;
  qty: number;
  unit_sell_price: number;
  unit_buy_price: number;
  gst_rate?: number;
  taxable_amount?: number;
  gst_amount?: number;
  line_total: number;
  line_cost: number;
  profit_amount?: number;
}

export interface UdhaarLedgerEntry {
  id: string;
  shop_id: string;
  customer_id: string;
  entry_type: UdhaarEntryType;
  amount: number;
  balance_after: number;
  payment_mode: "cash" | "upi" | null;
  bill_id: string | null;
  order_id: string | null;
  note: string | null;
  client_entry_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  shop_id: string;
  order_number: string;
  client_request_id: string | null;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string;
  fulfillment_type: FulfillmentType;
  delivery_address: string | null;
  note: string | null;
  payment_method: OrderPaymentMethod;
  payment_status: PaymentStatus;
  order_source?: "qr" | "phone" | "walk_in";
  payment_provider: string;
  payment_ref: string | null;
  payment_proof_path?: string | null;
  payment_proof_uploaded_at?: string | null;
  payment_proof_note?: string | null;
  paid_confirmed_at: string | null;
  paid_confirmed_by: string | null;
  status: OrderStatus;
  subtotal: number;
  gst_total?: number;
  total_amount: number;
  cost_total: number;
  profit_total?: number;
  bill_id: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  shop_id: string;
  order_id: string;
  product_id: string | null;
  product_name_snapshot: string;
  unit_snapshot: ProductUnit;
  qty: number;
  unit_sell_price: number;
  unit_buy_price: number;
  gst_rate?: number;
  taxable_amount?: number;
  gst_amount?: number;
  line_total: number;
  profit_amount?: number;
}

export interface ExportRecord {
  id: string;
  shop_id: string;
  report_type: string;
  date_from: string;
  date_to: string;
  summary: Record<string, number | string>;
  row_count: number;
  csv_filename: string;
  exported_by: string | null;
  created_at: string;
}

export interface PublicCatalogProduct {
  id: string;
  shop_id: string;
  shop_slug: string;
  category_id: string | null;
  name: string;
  name_local: string | null;
  unit: ProductUnit;
  allow_loose_weight: boolean;
  sell_price: number;
  gst_rate?: number;
  mrp: number | null;
  image_url: string | null;
  in_stock: boolean;
}

export interface IotDevice {
  id: string;
  shop_id: string;
  product_id: string | null;
  device_code: string;
  label: string;
  mqtt_username: string;
  tare_weight_kg: number;
  max_capacity_kg: number | null;
  low_weight_threshold_kg: number;
  calibration_factor: number;
  last_weight_kg: number | null;
  last_seen_at: string | null;
  is_low_stock: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product?: Pick<Product, "id" | "name" | "unit">;
}


