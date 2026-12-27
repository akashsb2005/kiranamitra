-- ==============================================================================
-- Kirana SaaS PWA — Migration 0001: Initial Schema
-- Multi-tenant Postgres schema for local Indian kirana & grocery stores.
-- ==============================================================================

create extension if not exists "pgcrypto";

-- Enums
create type shop_role as enum ('owner', 'staff');
create type product_unit as enum ('pcs', 'kg', 'g', 'l', 'ml', 'pack', 'dozen');
create type stock_movement_type as enum (
  'stock_in',
  'sale',
  'online_order',
  'online_order_cancel',
  'adjustment',
  'return'
);
create type payment_method as enum ('cash', 'upi', 'udhaar', 'split');
create type order_payment_method as enum ('upi', 'cash');
create type payment_status as enum ('unpaid', 'awaiting_verification', 'partial', 'paid', 'refunded');
create type order_status as enum ('pending', 'accepted', 'ready', 'completed', 'rejected', 'cancelled');
create type fulfillment_type as enum ('pickup', 'delivery');
create type bill_status as enum ('completed', 'voided');
create type udhaar_entry_type as enum (
  'debit_sale',
  'credit_payment',
  'adjustment_debit',
  'adjustment_credit'
);
create type subscription_status as enum (
  'trialing',
  'active',
  'past_due',
  'halted',
  'cancelled',
  'expired'
);
create type alert_type as enum (
  'new_order',
  'low_stock',
  'iot_low_weight',
  'expiring_soon',
  'device_offline',
  'subscription'
);
create type alert_severity as enum ('info', 'warning', 'critical');

-- Utility trigger to keep updated_at fresh
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Profiles (1:1 with auth.users)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'kn')),
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated_at
  before update on profiles for each row execute function set_updated_at();

-- Auto-create profile row when a user signs up via Supabase Auth
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, preferred_locale)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.phone,
    case
      when new.raw_user_meta_data ->> 'preferred_locale' in ('en', 'kn')
        then new.raw_user_meta_data ->> 'preferred_locale'
      else 'en'
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- 2. Shops (Tenants)
create table shops (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,48}[a-z0-9]$'),
  name text not null,
  name_local text,
  phone text not null,
  address text,
  city text,
  state text default 'Karnataka',
  pincode text,
  gstin text,
  upi_id text,
  upi_payee_name text,
  logo_url text,
  default_locale text not null default 'en' check (default_locale in ('en', 'kn')),
  receipt_footer text,
  accept_public_orders boolean not null default true,
  allow_pickup boolean not null default true,
  allow_delivery boolean not null default false,
  allow_negative_stock boolean not null default true,
  staff_can_confirm_payment boolean not null default true,
  -- Subscription state (₹299/month via Razorpay, 10-minute trial)
  subscription_status subscription_status not null default 'trialing',
  trial_ends_at timestamptz not null default (now() + interval '10 minutes'),
  current_period_end timestamptz,
  grace_until timestamptz,
  razorpay_customer_id text,
  razorpay_subscription_id text unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_shops_updated_at
  before update on shops for each row execute function set_updated_at();

-- 3. Atomic per-shop sequential counters (bill #, order #)
create table shop_counters (
  shop_id uuid primary key references shops(id) on delete cascade,
  next_bill_seq bigint not null default 1,
  next_order_seq bigint not null default 1
);

-- 4. Shop Members (owners & staff)
create table shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role shop_role not null,
  is_active boolean not null default true,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);
create index idx_shop_members_user on shop_members(user_id) where is_active;
create index idx_shop_members_shop on shop_members(shop_id) where is_active;

-- 5. Categories
create table categories (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null,
  name_local text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (shop_id, name)
);

-- 6. Suppliers
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null,
  phone text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_suppliers_shop on suppliers(shop_id) where is_active;
create trigger trg_suppliers_updated_at
  before update on suppliers for each row execute function set_updated_at();

-- 7. Products
create table products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  name text not null,
  name_local text,
  barcode text,
  unit product_unit not null default 'pcs',
  allow_loose_weight boolean not null default false,
  buy_price numeric(12,2) not null default 0 check (buy_price >= 0),
  sell_price numeric(12,2) not null check (sell_price >= 0),
  mrp numeric(12,2) check (mrp is null or mrp >= 0),
  stock_qty numeric(12,3) not null default 0,
  low_stock_level numeric(12,3) not null default 5 check (low_stock_level >= 0),
  image_url text,
  show_in_catalog boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index idx_products_shop_barcode on products(shop_id, barcode)
  where barcode is not null and barcode <> '';
create index idx_products_shop_active on products(shop_id, is_active, name);
create index idx_products_low_stock on products(shop_id)
  where is_active and stock_qty <= low_stock_level;
create trigger trg_products_updated_at
  before update on products for each row execute function set_updated_at();

-- 8. Stock Batches (Incoming stock + expiry tracking)
create table stock_batches (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  supplier_id uuid references suppliers(id) on delete set null,
  batch_no text,
  qty_received numeric(12,3) not null check (qty_received > 0),
  qty_remaining numeric(12,3) not null check (qty_remaining >= 0),
  unit_cost numeric(12,2) not null check (unit_cost >= 0),
  expiry_date date,
  notes text,
  client_request_id uuid,
  received_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (shop_id, client_request_id)
);
create index idx_batches_shop_expiry on stock_batches(shop_id, expiry_date)
  where expiry_date is not null and qty_remaining > 0;
create index idx_batches_product on stock_batches(product_id, created_at);

-- 9. Stock Movements (Immutable audit ledger)
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  batch_id uuid references stock_batches(id) on delete set null,
  movement_type stock_movement_type not null,
  qty_change numeric(12,3) not null,
  stock_after numeric(12,3) not null,
  unit_cost numeric(12,2),
  ref_type text,
  ref_id uuid,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_movements_shop_prod on stock_movements(shop_id, product_id, created_at desc);

-- 10. Customers (Udhaar + QR order customers)
create table customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null,
  phone text not null,
  address text,
  notes text,
  credit_limit numeric(12,2) check (credit_limit is null or credit_limit >= 0),
  udhaar_balance numeric(12,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, phone)
);
create index idx_customers_shop_udhaar on customers(shop_id, udhaar_balance desc)
  where udhaar_balance > 0;
create trigger trg_customers_updated_at
  before update on customers for each row execute function set_updated_at();

-- 11. Public QR Customer Orders
create table orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  order_number text not null,
  client_request_id uuid,
  customer_id uuid references customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  fulfillment_type fulfillment_type not null default 'pickup',
  delivery_address text,
  note text,
  payment_method order_payment_method not null,
  payment_status payment_status not null default 'unpaid',
  payment_provider text not null default 'manual_upi',
  payment_ref text,
  paid_confirmed_at timestamptz,
  paid_confirmed_by uuid references auth.users(id) on delete set null,
  status order_status not null default 'pending',
  subtotal numeric(12,2) not null check (subtotal >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  cost_total numeric(12,2) not null default 0,
  bill_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, order_number),
  unique (shop_id, client_request_id)
);
create index idx_orders_shop_status on orders(shop_id, status, created_at desc);
create trigger trg_orders_updated_at
  before update on orders for each row execute function set_updated_at();

create table order_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  product_name_snapshot text not null,
  unit_snapshot product_unit not null,
  qty numeric(12,3) not null check (qty > 0),
  unit_sell_price numeric(12,2) not null check (unit_sell_price >= 0),
  unit_buy_price numeric(12,2) not null default 0,
  line_total numeric(12,2) not null check (line_total >= 0)
);
create index idx_order_items_order on order_items(order_id);

-- 12. Counter Bills (offline sync idempotent via client_bill_id)
create table bills (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  bill_number text not null,
  client_bill_id uuid not null,
  customer_id uuid references customers(id) on delete set null,
  order_id uuid references orders(id) on delete set null,
  payment_method payment_method not null,
  payment_status payment_status not null default 'paid',
  subtotal numeric(12,2) not null check (subtotal >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  paid_amount numeric(12,2) not null default 0 check (paid_amount >= 0),
  udhaar_amount numeric(12,2) not null default 0 check (udhaar_amount >= 0),
  cost_total numeric(12,2) not null default 0,
  status bill_status not null default 'completed',
  offline_created boolean not null default false,
  billed_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  unique (shop_id, bill_number),
  unique (shop_id, client_bill_id)
);
create index idx_bills_shop_billed_at on bills(shop_id, billed_at desc);

alter table orders
  add constraint fk_orders_bill foreign key (bill_id) references bills(id) on delete set null;

create table bill_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  bill_id uuid not null references bills(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  product_name_snapshot text not null,
  unit_snapshot product_unit not null,
  qty numeric(12,3) not null check (qty > 0),
  unit_sell_price numeric(12,2) not null check (unit_sell_price >= 0),
  unit_buy_price numeric(12,2) not null default 0,
  line_total numeric(12,2) not null check (line_total >= 0),
  line_cost numeric(12,2) not null default 0
);
create index idx_bill_items_bill on bill_items(bill_id);

-- 13. Modular Payment Transactions
create table payment_transactions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  order_id uuid references orders(id) on delete set null,
  bill_id uuid references bills(id) on delete set null,
  provider text not null,
  provider_txn_id text,
  method text not null,
  amount numeric(12,2) not null check (amount >= 0),
  status text not null check (status in ('initiated', 'confirmed', 'failed', 'refunded')),
  confirmed_by uuid references auth.users(id) on delete set null,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index idx_pay_txn_provider_id on payment_transactions(provider, provider_txn_id)
  where provider_txn_id is not null;
create index idx_pay_txn_shop on payment_transactions(shop_id, created_at desc);
create trigger trg_pay_txn_updated_at
  before update on payment_transactions for each row execute function set_updated_at();

-- 14. Udhaar Ledger (Immutable append-only)
create table udhaar_ledger (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete restrict,
  entry_type udhaar_entry_type not null,
  amount numeric(12,2) not null check (amount > 0),
  balance_after numeric(12,2) not null,
  payment_mode text check (payment_mode is null or payment_mode in ('cash', 'upi')),
  bill_id uuid references bills(id) on delete set null,
  order_id uuid references orders(id) on delete set null,
  note text,
  client_entry_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (shop_id, client_entry_id)
);
create index idx_udhaar_customer on udhaar_ledger(shop_id, customer_id, created_at desc);

-- 15. Razorpay Subscription Events (Idempotent webhook log)
create table subscription_events (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete set null,
  provider text not null default 'razorpay',
  event_id text not null unique,
  event_type text not null,
  status text,
  amount_paise int,
  payload jsonb not null,
  processed_at timestamptz not null default now()
);
create index idx_sub_events_shop on subscription_events(shop_id, processed_at desc);

-- 16. IoT Devices (Inventory Monitoring ONLY — NOT for customer billing)
create table iot_devices (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  device_code text not null unique,
  label text not null,
  mqtt_username text not null unique,
  device_secret_hash text not null,
  tare_weight_kg numeric(10,3) not null default 0,
  max_capacity_kg numeric(10,3),
  low_weight_threshold_kg numeric(10,3) not null default 5 check (low_weight_threshold_kg >= 0),
  calibration_factor numeric(12,4) not null default 1,
  last_weight_kg numeric(10,3),
  last_seen_at timestamptz,
  is_low_stock boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_iot_devices_shop on iot_devices(shop_id) where is_active;
create trigger trg_iot_devices_updated_at
  before update on iot_devices for each row execute function set_updated_at();

-- 17. IoT Weight Readings
create table iot_readings (
  id bigserial primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  device_id uuid not null references iot_devices(id) on delete cascade,
  gross_weight_kg numeric(10,3) not null,
  net_weight_kg numeric(10,3) not null,
  rssi int,
  recorded_at timestamptz not null default now()
);
create index idx_iot_readings_device_time on iot_readings(device_id, recorded_at desc);

-- 18. Unified Alerts (Realtime subscribed by shop dashboard)
create table alerts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  alert_type alert_type not null,
  severity alert_severity not null default 'info',
  title_key text not null,
  payload jsonb not null default '{}'::jsonb,
  ref_type text,
  ref_id uuid,
  is_read boolean not null default false,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_alerts_shop_unread on alerts(shop_id, is_read, created_at desc);

-- 19. Rate Limits
create table rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count int not null default 1
);

-- 20. Audit Logs
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index idx_audit_logs_shop on audit_logs(shop_id, created_at desc);

-- Sanitized read-only catalog view (never exposes buy_price or exact stock_qty)
create or replace view public_shop_catalog as
select
  p.id,
  p.shop_id,
  s.slug as shop_slug,
  p.category_id,
  p.name,
  p.name_local,
  p.unit,
  p.allow_loose_weight,
  p.sell_price,
  p.mrp,
  p.image_url,
  (p.stock_qty > 0) as in_stock
from products p
join shops s on s.id = p.shop_id
where p.is_active = true
  and p.show_in_catalog = true
  and s.is_active = true
  and s.accept_public_orders = true;

