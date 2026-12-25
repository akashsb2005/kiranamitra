-- ==============================================================================
-- Kirana SaaS PWA — Migration 0008: GST, Per-Item Profit, Order->Bill & Exports
-- Backward-compatible additive migration (safe to run on live Supabase DB).
-- ==============================================================================

-- 1. Shop GST pricing mode (MRP/kirana shelf prices are typically GST-inclusive)
alter table shops
  add column if not exists gst_inclusive boolean not null default true;

-- 2. Product GST rate (%)
alter table products
  add column if not exists gst_rate numeric(5,2) not null default 0
  check (gst_rate >= 0 and gst_rate <= 28);

-- 3. Order GST & Profit columns
alter table orders
  add column if not exists gst_total numeric(12,2) not null default 0,
  add column if not exists profit_total numeric(12,2) not null default 0;

alter table order_items
  add column if not exists gst_rate numeric(5,2) not null default 0,
  add column if not exists taxable_amount numeric(12,2) not null default 0,
  add column if not exists gst_amount numeric(12,2) not null default 0,
  add column if not exists profit_amount numeric(12,2) not null default 0;

-- 4. Bill GST & Profit columns
alter table bills
  add column if not exists gst_total numeric(12,2) not null default 0,
  add column if not exists profit_total numeric(12,2) not null default 0;

alter table bill_items
  add column if not exists gst_rate numeric(5,2) not null default 0,
  add column if not exists taxable_amount numeric(12,2) not null default 0,
  add column if not exists gst_amount numeric(12,2) not null default 0,
  add column if not exists profit_amount numeric(12,2) not null default 0;

-- 5. Export Records (automatic audit log of every exported report & stock diff)
create table if not exists export_records (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  report_type text not null default 'transactions_profit_stock',
  date_from timestamptz not null,
  date_to timestamptz not null,
  summary jsonb not null default '{}'::jsonb,
  row_count int not null default 0,
  csv_filename text not null,
  exported_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_export_records_shop on export_records(shop_id, created_at desc);

alter table export_records enable row level security;

drop policy if exists export_records_select on export_records;
create policy export_records_select on export_records
  for select using (is_shop_member(shop_id));

drop policy if exists export_records_insert on export_records;
create policy export_records_insert on export_records
  for insert with check (is_shop_member(shop_id));

-- 6. Helper: Calculate GST & profit breakdown for a line item
create or replace function calc_gst_profit(
  p_qty numeric,
  p_unit_sell numeric,
  p_unit_buy numeric,
  p_gst_rate numeric,
  p_gst_inclusive boolean
)
returns jsonb
language plpgsql
immutable
as $$
declare
  v_raw numeric(12,2) := round(p_qty * p_unit_sell, 2);
  v_rate numeric(5,2) := greatest(0, coalesce(p_gst_rate, 0));
  v_taxable numeric(12,2);
  v_gst numeric(12,2);
  v_line_total numeric(12,2);
  v_line_cost numeric(12,2) := round(p_qty * coalesce(p_unit_buy, 0), 2);
  v_profit numeric(12,2);
begin
  if p_gst_inclusive then
    v_line_total := v_raw;
    if v_rate > 0 then
      v_taxable := round(v_raw / (1 + v_rate / 100.0), 2);
      v_gst := round(v_line_total - v_taxable, 2);
    else
      v_taxable := v_raw;
      v_gst := 0;
    end if;
    -- Net profit after removing GST liability on shelf/MRP price
    v_profit := round(v_taxable - v_line_cost, 2);
  else
    v_taxable := v_raw;
    v_gst := round(v_taxable * v_rate / 100.0, 2);
    v_line_total := round(v_taxable + v_gst, 2);
    v_profit := round(v_taxable - v_line_cost, 2);
  end if;

  return jsonb_build_object(
    'taxable', v_taxable,
    'gst', v_gst,
    'line_total', v_line_total,
    'line_cost', v_line_cost,
    'profit', v_profit
  );
end;
$$;

-- 7. Updated record_stock_in: optionally updates sell_price & gst_rate too
create or replace function record_stock_in(
  p_shop_id uuid,
  p_product_id uuid,
  p_qty numeric,
  p_unit_cost numeric,
  p_supplier_id uuid default null,
  p_batch_no text default null,
  p_expiry_date date default null,
  p_notes text default null,
  p_update_buy_price boolean default true,
  p_client_request_id uuid default null,
  p_sell_price numeric default null,
  p_gst_rate numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_product public.products%rowtype;
  v_existing public.stock_batches%rowtype;
  v_batch_id uuid;
  v_new_stock numeric(12,3);
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;
  if p_qty is null or p_qty <= 0 then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_unit_cost is null or p_unit_cost < 0 then
    raise exception 'INVALID_COST';
  end if;

  if p_client_request_id is not null then
    select * into v_existing
    from public.stock_batches
    where shop_id = p_shop_id and client_request_id = p_client_request_id;
    if found then
      select stock_qty into v_new_stock from public.products where id = v_existing.product_id;
      return jsonb_build_object(
        'batch_id', v_existing.id,
        'product_id', v_existing.product_id,
        'stock_after', v_new_stock,
        'idempotent_replay', true
      );
    end if;
  end if;

  select * into v_product
  from public.products
  where id = p_product_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'PRODUCT_NOT_FOUND';
  end if;

  if p_supplier_id is not null then
    if not exists (select 1 from public.suppliers where id = p_supplier_id and shop_id = p_shop_id) then
      raise exception 'SUPPLIER_NOT_FOUND';
    end if;
  end if;

  insert into public.stock_batches (
    shop_id, product_id, supplier_id, batch_no,
    qty_received, qty_remaining, unit_cost, expiry_date,
    notes, client_request_id, received_by
  ) values (
    p_shop_id, p_product_id, p_supplier_id, nullif(trim(coalesce(p_batch_no, '')), ''),
    p_qty, p_qty, p_unit_cost, p_expiry_date,
    nullif(trim(coalesce(p_notes, '')), ''), p_client_request_id, v_user_id
  ) returning id into v_batch_id;

  v_new_stock := v_product.stock_qty + p_qty;

  update public.products
  set stock_qty = v_new_stock,
      buy_price = case when p_update_buy_price then p_unit_cost else buy_price end,
      sell_price = case when p_sell_price is not null and p_sell_price >= 0 then round(p_sell_price, 2) else sell_price end,
      gst_rate = case when p_gst_rate is not null and p_gst_rate >= 0 and p_gst_rate <= 28 then p_gst_rate else gst_rate end
  where id = p_product_id;

  insert into public.stock_movements (
    shop_id, product_id, batch_id, movement_type,
    qty_change, stock_after, unit_cost, ref_type, ref_id, note, created_by
  ) values (
    p_shop_id, p_product_id, v_batch_id, 'stock_in',
    p_qty, v_new_stock, p_unit_cost, 'stock_batch', v_batch_id,
    nullif(trim(coalesce(p_notes, '')), ''), v_user_id
  );

  if v_new_stock > v_product.low_stock_level then
    update public.alerts
    set resolved_at = now(), is_read = true
    where shop_id = p_shop_id
      and alert_type = 'low_stock'
      and ref_id = p_product_id
      and resolved_at is null;
  end if;

  return jsonb_build_object(
    'batch_id', v_batch_id,
    'product_id', p_product_id,
    'stock_after', v_new_stock,
    'idempotent_replay', false
  );
end;
$$;

-- 8. Updated create_counter_bill: supports per-item selling price override + GST + profit
create or replace function create_counter_bill(
  p_shop_id uuid,
  p_client_bill_id uuid,
  p_items jsonb,
  p_payment_method payment_method,
  p_paid_amount numeric default null,
  p_discount_amount numeric default 0,
  p_customer_id uuid default null,
  p_offline_created boolean default false,
  p_billed_at timestamptz default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_shop public.shops%rowtype;
  v_existing public.bills%rowtype;
  v_seq bigint;
  v_bill_number text;
  v_bill_id uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty numeric(12,3);
  v_unit_sell numeric(12,2);
  v_calc jsonb;
  v_subtotal numeric(12,2) := 0;
  v_gst_total numeric(12,2) := 0;
  v_cost_total numeric(12,2) := 0;
  v_profit_total numeric(12,2) := 0;
  v_discount numeric(12,2) := greatest(0, coalesce(p_discount_amount, 0));
  v_total numeric(12,2);
  v_paid numeric(12,2);
  v_udhaar numeric(12,2);
  v_pay_status payment_status;
  v_new_stock numeric(12,3);
  v_remaining_to_fifo numeric(12,3);
  v_batch record;
  v_take numeric(12,3);
  v_customer public.customers%rowtype;
  v_new_balance numeric(12,2);
  v_billed_ts timestamptz := coalesce(p_billed_at, now());
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;
  if p_client_bill_id is null then
    raise exception 'MISSING_CLIENT_BILL_ID';
  end if;

  select * into v_existing
  from public.bills
  where shop_id = p_shop_id and client_bill_id = p_client_bill_id;

  if found then
    return jsonb_build_object(
      'bill_id', v_existing.id,
      'bill_number', v_existing.bill_number,
      'total_amount', v_existing.total_amount,
      'gst_total', v_existing.gst_total,
      'profit_total', v_existing.profit_total,
      'paid_amount', v_existing.paid_amount,
      'udhaar_amount', v_existing.udhaar_amount,
      'idempotent_replay', true
    );
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_BILL';
  end if;

  select * into v_shop from public.shops where id = p_shop_id;
  if not found then
    raise exception 'SHOP_NOT_FOUND';
  end if;

  if p_customer_id is not null then
    select * into v_customer
    from public.customers
    where id = p_customer_id and shop_id = p_shop_id
    for update;
    if not found then
      raise exception 'CUSTOMER_NOT_FOUND';
    end if;
  end if;

  -- First pass: compute totals, GST, cost & profit
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round(coalesce((v_item ->> 'qty')::numeric, 0), 3);
    if v_qty <= 0 then
      raise exception 'INVALID_ITEM_QTY';
    end if;

    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
      and shop_id = p_shop_id
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND';
    end if;

    if not v_shop.allow_negative_stock and v_product.stock_qty < v_qty then
      raise exception 'INSUFFICIENT_STOCK:%', v_product.name;
    end if;

    -- Staff/owner may pass custom selling price at counter (validated >= 0)
    if (v_item ->> 'unit_sell_price') is not null and (v_item ->> 'unit_sell_price')::numeric >= 0 then
      v_unit_sell := round((v_item ->> 'unit_sell_price')::numeric, 2);
    else
      v_unit_sell := v_product.sell_price;
    end if;

    v_calc := calc_gst_profit(v_qty, v_unit_sell, v_product.buy_price, v_product.gst_rate, v_shop.gst_inclusive);
    v_subtotal := v_subtotal + (v_calc ->> 'line_total')::numeric;
    v_gst_total := v_gst_total + (v_calc ->> 'gst')::numeric;
    v_cost_total := v_cost_total + (v_calc ->> 'line_cost')::numeric;
    v_profit_total := v_profit_total + (v_calc ->> 'profit')::numeric;
  end loop;

  if v_discount > v_subtotal then
    v_discount := v_subtotal;
  end if;

  v_total := round(v_subtotal - v_discount, 2);
  v_profit_total := round(v_profit_total - v_discount, 2);

  if p_payment_method = 'udhaar' then
    v_paid := 0;
    v_udhaar := v_total;
  elsif p_payment_method = 'split' then
    v_paid := round(greatest(0, least(coalesce(p_paid_amount, 0), v_total)), 2);
    v_udhaar := round(v_total - v_paid, 2);
  else
    v_paid := v_total;
    v_udhaar := 0;
  end if;

  if v_udhaar > 0 and p_customer_id is null then
    raise exception 'CUSTOMER_REQUIRED_FOR_UDHAAR';
  end if;

  if v_udhaar = 0 then
    v_pay_status := 'paid';
  elsif v_paid > 0 then
    v_pay_status := 'partial';
  else
    v_pay_status := 'unpaid';
  end if;

  insert into public.shop_counters (shop_id, next_bill_seq, next_order_seq)
  values (p_shop_id, 1, 1)
  on conflict (shop_id) do nothing;

  update public.shop_counters
  set next_bill_seq = next_bill_seq + 1
  where shop_id = p_shop_id
  returning next_bill_seq - 1 into v_seq;

  v_bill_number := 'BILL-' || lpad(v_seq::text, 5, '0');

  insert into public.bills (
    shop_id, bill_number, client_bill_id, customer_id,
    payment_method, payment_status,
    subtotal, discount_amount, gst_total, total_amount, paid_amount, udhaar_amount, cost_total, profit_total,
    status, offline_created, billed_at, synced_at, notes, created_by
  ) values (
    p_shop_id, v_bill_number, p_client_bill_id, p_customer_id,
    p_payment_method, v_pay_status,
    v_subtotal, v_discount, v_gst_total, v_total, v_paid, v_udhaar, v_cost_total, v_profit_total,
    'completed', coalesce(p_offline_created, false), v_billed_ts, now(),
    nullif(trim(coalesce(p_notes, '')), ''), v_user_id
  ) returning id into v_bill_id;

  -- Second pass: insert bill_items, optionally update product sell price, deplete FIFO batches
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round((v_item ->> 'qty')::numeric, 3);
    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid and shop_id = p_shop_id;

    if (v_item ->> 'unit_sell_price') is not null and (v_item ->> 'unit_sell_price')::numeric >= 0 then
      v_unit_sell := round((v_item ->> 'unit_sell_price')::numeric, 2);
      if coalesce((v_item ->> 'update_product_price')::boolean, false) then
        update public.products set sell_price = v_unit_sell where id = v_product.id;
      end if;
    else
      v_unit_sell := v_product.sell_price;
    end if;

    v_calc := calc_gst_profit(v_qty, v_unit_sell, v_product.buy_price, v_product.gst_rate, v_shop.gst_inclusive);

    insert into public.bill_items (
      shop_id, bill_id, product_id,
      product_name_snapshot, unit_snapshot,
      qty, unit_sell_price, unit_buy_price,
      gst_rate, taxable_amount, gst_amount,
      line_total, line_cost, profit_amount
    ) values (
      p_shop_id, v_bill_id, v_product.id,
      v_product.name, v_product.unit,
      v_qty, v_unit_sell, v_product.buy_price,
      v_product.gst_rate, (v_calc ->> 'taxable')::numeric, (v_calc ->> 'gst')::numeric,
      (v_calc ->> 'line_total')::numeric, (v_calc ->> 'line_cost')::numeric, (v_calc ->> 'profit')::numeric
    );

    v_remaining_to_fifo := v_qty;
    for v_batch in
      select id, qty_remaining
      from public.stock_batches
      where product_id = v_product.id
        and shop_id = p_shop_id
        and qty_remaining > 0
      order by expiry_date asc nulls last, created_at asc
      for update
    loop
      exit when v_remaining_to_fifo <= 0;
      v_take := least(v_batch.qty_remaining, v_remaining_to_fifo);
      update public.stock_batches set qty_remaining = qty_remaining - v_take where id = v_batch.id;
      v_remaining_to_fifo := v_remaining_to_fifo - v_take;
    end loop;

    v_new_stock := v_product.stock_qty - v_qty;
    update public.products set stock_qty = v_new_stock where id = v_product.id;

    insert into public.stock_movements (
      shop_id, product_id, movement_type,
      qty_change, stock_after, unit_cost, ref_type, ref_id, created_by
    ) values (
      p_shop_id, v_product.id, 'sale',
      -v_qty, v_new_stock, v_product.buy_price, 'bill', v_bill_id, v_user_id
    );

    if v_new_stock <= v_product.low_stock_level then
      if not exists (
        select 1 from public.alerts
        where shop_id = p_shop_id and alert_type = 'low_stock' and ref_id = v_product.id and resolved_at is null
      ) then
        insert into public.alerts (shop_id, alert_type, severity, title_key, payload, ref_type, ref_id)
        values (
          p_shop_id, 'low_stock', 'warning', 'alerts.lowStock',
          jsonb_build_object('product_name', v_product.name, 'stock_qty', v_new_stock, 'unit', v_product.unit),
          'product', v_product.id
        );
      end if;
    end if;
  end loop;

  if v_paid > 0 then
    insert into public.payment_transactions (
      shop_id, bill_id, provider, method, amount, status, confirmed_by
    ) values (
      p_shop_id, v_bill_id,
      case when p_payment_method = 'upi' then 'manual_upi' else 'cash' end,
      case when p_payment_method = 'upi' then 'upi' else 'cash' end,
      v_paid, 'confirmed', v_user_id
    );
  end if;

  if v_udhaar > 0 then
    v_new_balance := round(v_customer.udhaar_balance + v_udhaar, 2);
    update public.customers set udhaar_balance = v_new_balance where id = p_customer_id;

    insert into public.udhaar_ledger (
      shop_id, customer_id, entry_type, amount, balance_after,
      bill_id, note, created_by
    ) values (
      p_shop_id, p_customer_id, 'debit_sale', v_udhaar, v_new_balance,
      v_bill_id, 'Bill ' || v_bill_number, v_user_id
    );
  end if;

  return jsonb_build_object(
    'bill_id', v_bill_id,
    'bill_number', v_bill_number,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'gst_total', v_gst_total,
    'total_amount', v_total,
    'profit_total', v_profit_total,
    'paid_amount', v_paid,
    'udhaar_amount', v_udhaar,
    'idempotent_replay', false
  );
end;
$$;

-- 9. Convert QR Order -> Official GST Bill (NO double stock deduction!)
create or replace function convert_order_to_bill(
  p_shop_id uuid,
  p_order_id uuid,
  p_discount_amount numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_shop public.shops%rowtype;
  v_order public.orders%rowtype;
  v_existing_bill public.bills%rowtype;
  v_seq bigint;
  v_bill_number text;
  v_bill_id uuid;
  v_oi record;
  v_gst_rate numeric(5,2);
  v_calc jsonb;
  v_subtotal numeric(12,2) := 0;
  v_gst_total numeric(12,2) := 0;
  v_cost_total numeric(12,2) := 0;
  v_profit_total numeric(12,2) := 0;
  v_discount numeric(12,2) := greatest(0, coalesce(p_discount_amount, 0));
  v_total numeric(12,2);
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;

  select * into v_shop from public.shops where id = p_shop_id;
  select * into v_order
  from public.orders
  where id = p_order_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if v_order.status in ('rejected', 'cancelled') then
    raise exception 'CANNOT_BILL_CANCELLED_ORDER';
  end if;

  -- Return existing bill if already generated
  if v_order.bill_id is not null then
    select * into v_existing_bill from public.bills where id = v_order.bill_id;
    if found then
      return jsonb_build_object(
        'bill_id', v_existing_bill.id,
        'bill_number', v_existing_bill.bill_number,
        'total_amount', v_existing_bill.total_amount,
        'gst_total', v_existing_bill.gst_total,
        'profit_total', v_existing_bill.profit_total,
        'already_exists', true
      );
    end if;
  end if;

  -- Compute GST & profit for every order item
  for v_oi in select * from public.order_items where order_id = p_order_id
  loop
    select coalesce(gst_rate, 0) into v_gst_rate from public.products where id = v_oi.product_id;
    v_gst_rate := coalesce(v_gst_rate, v_oi.gst_rate, 0);
    v_calc := calc_gst_profit(v_oi.qty, v_oi.unit_sell_price, v_oi.unit_buy_price, v_gst_rate, v_shop.gst_inclusive);

    update public.order_items
    set gst_rate = v_gst_rate,
        taxable_amount = (v_calc ->> 'taxable')::numeric,
        gst_amount = (v_calc ->> 'gst')::numeric,
        profit_amount = (v_calc ->> 'profit')::numeric
    where id = v_oi.id;

    v_subtotal := v_subtotal + (v_calc ->> 'line_total')::numeric;
    v_gst_total := v_gst_total + (v_calc ->> 'gst')::numeric;
    v_cost_total := v_cost_total + (v_calc ->> 'line_cost')::numeric;
    v_profit_total := v_profit_total + (v_calc ->> 'profit')::numeric;
  end loop;

  if v_discount > v_subtotal then v_discount := v_subtotal; end if;
  v_total := round(v_subtotal - v_discount, 2);
  v_profit_total := round(v_profit_total - v_discount, 2);

  insert into public.shop_counters (shop_id, next_bill_seq, next_order_seq)
  values (p_shop_id, 1, 1)
  on conflict (shop_id) do nothing;

  update public.shop_counters
  set next_bill_seq = next_bill_seq + 1
  where shop_id = p_shop_id
  returning next_bill_seq - 1 into v_seq;

  v_bill_number := 'BILL-' || lpad(v_seq::text, 5, '0');

  insert into public.bills (
    shop_id, bill_number, client_bill_id, customer_id, order_id,
    payment_method, payment_status,
    subtotal, discount_amount, gst_total, total_amount,
    paid_amount, udhaar_amount, cost_total, profit_total,
    status, offline_created, billed_at, synced_at, notes, created_by
  ) values (
    p_shop_id, v_bill_number, gen_random_uuid(), v_order.customer_id, v_order.id,
    case when v_order.payment_method = 'upi' then 'upi'::payment_method else 'cash'::payment_method end,
    case when v_order.payment_status = 'paid' then 'paid'::payment_status else 'unpaid'::payment_status end,
    v_subtotal, v_discount, v_gst_total, v_total,
    case when v_order.payment_status = 'paid' then v_total else 0 end,
    0, v_cost_total, v_profit_total,
    'completed', false, now(), now(), 'Generated from ' || v_order.order_number, v_user_id
  ) returning id into v_bill_id;

  insert into public.bill_items (
    shop_id, bill_id, product_id,
    product_name_snapshot, unit_snapshot,
    qty, unit_sell_price, unit_buy_price,
    gst_rate, taxable_amount, gst_amount,
    line_total, line_cost, profit_amount
  )
  select
    p_shop_id, v_bill_id, oi.product_id,
    oi.product_name_snapshot, oi.unit_snapshot,
    oi.qty, oi.unit_sell_price, oi.unit_buy_price,
    oi.gst_rate, oi.taxable_amount, oi.gst_amount,
    oi.line_total, round(oi.qty * oi.unit_buy_price, 2), oi.profit_amount
  from public.order_items oi
  where oi.order_id = p_order_id;

  update public.orders
  set bill_id = v_bill_id,
      gst_total = v_gst_total,
      profit_total = v_profit_total,
      cost_total = v_cost_total,
      total_amount = v_total
  where id = p_order_id;

  return jsonb_build_object(
    'bill_id', v_bill_id,
    'bill_number', v_bill_number,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'gst_total', v_gst_total,
    'total_amount', v_total,
    'profit_total', v_profit_total,
    'already_exists', false
  );
end;
$$;

-- 10. Updated place_customer_order: also records GST & profit snapshot on every order!
create or replace function place_customer_order(
  p_shop_slug text,
  p_client_request_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_fulfillment_type fulfillment_type,
  p_delivery_address text,
  p_payment_method order_payment_method,
  p_items jsonb,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop public.shops%rowtype;
  v_existing public.orders%rowtype;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty numeric(12,3);
  v_calc jsonb;
  v_subtotal numeric(12,2) := 0;
  v_gst_total numeric(12,2) := 0;
  v_cost_total numeric(12,2) := 0;
  v_profit_total numeric(12,2) := 0;
  v_seq bigint;
  v_order_number text;
  v_order_id uuid;
  v_customer_id uuid;
  v_new_stock numeric(12,3);
  v_provider text;
begin
  select * into v_shop
  from public.shops
  where slug = lower(trim(p_shop_slug)) and is_active = true;

  if not found then
    raise exception 'SHOP_NOT_FOUND';
  end if;
  if not v_shop.accept_public_orders then
    raise exception 'ORDERS_PAUSED';
  end if;
  if not shop_is_writable(v_shop.id) then
    raise exception 'SHOP_UNAVAILABLE';
  end if;
  if p_fulfillment_type = 'delivery' and not v_shop.allow_delivery then
    raise exception 'DELIVERY_NOT_AVAILABLE';
  end if;

  if p_client_request_id is not null then
    select * into v_existing
    from public.orders
    where shop_id = v_shop.id and client_request_id = p_client_request_id;
    if found then
      return jsonb_build_object(
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'total_amount', v_existing.total_amount,
        'payment_status', v_existing.payment_status,
        'payment_method', v_existing.payment_method,
        'upi_id', v_shop.upi_id,
        'upi_payee_name', coalesce(v_shop.upi_payee_name, v_shop.name),
        'idempotent_replay', true
      );
    end if;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_ORDER';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round(coalesce((v_item ->> 'qty')::numeric, 0), 3);
    if v_qty <= 0 or v_qty > 500 then
      raise exception 'INVALID_ITEM_QTY';
    end if;

    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
      and shop_id = v_shop.id
      and is_active = true
      and show_in_catalog = true
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_AVAILABLE';
    end if;
    if v_product.stock_qty < v_qty then
      raise exception 'OUT_OF_STOCK:%', v_product.name;
    end if;

    v_calc := calc_gst_profit(v_qty, v_product.sell_price, v_product.buy_price, v_product.gst_rate, v_shop.gst_inclusive);
    v_subtotal := v_subtotal + (v_calc ->> 'line_total')::numeric;
    v_gst_total := v_gst_total + (v_calc ->> 'gst')::numeric;
    v_cost_total := v_cost_total + (v_calc ->> 'line_cost')::numeric;
    v_profit_total := v_profit_total + (v_calc ->> 'profit')::numeric;
  end loop;

  insert into public.customers (shop_id, name, phone, address)
  values (
    v_shop.id, trim(p_customer_name), trim(p_customer_phone),
    nullif(trim(coalesce(p_delivery_address, '')), '')
  )
  on conflict (shop_id, phone) do update set name = excluded.name
  returning id into v_customer_id;

  insert into public.shop_counters (shop_id, next_bill_seq, next_order_seq)
  values (v_shop.id, 1, 1)
  on conflict (shop_id) do nothing;

  update public.shop_counters
  set next_order_seq = next_order_seq + 1
  where shop_id = v_shop.id
  returning next_order_seq - 1 into v_seq;

  v_order_number := 'ORD-' || lpad(v_seq::text, 4, '0');
  v_provider := case when p_payment_method = 'upi' then 'manual_upi' else 'cash' end;

  insert into public.orders (
    shop_id, order_number, client_request_id, customer_id,
    customer_name, customer_phone, fulfillment_type, delivery_address, note,
    payment_method, payment_status, payment_provider,
    status, subtotal, gst_total, total_amount, cost_total, profit_total
  ) values (
    v_shop.id, v_order_number, p_client_request_id, v_customer_id,
    trim(p_customer_name), trim(p_customer_phone), p_fulfillment_type,
    nullif(trim(coalesce(p_delivery_address, '')), ''),
    nullif(trim(coalesce(p_note, '')), ''),
    p_payment_method, 'unpaid', v_provider,
    'pending', v_subtotal, v_gst_total, v_subtotal, v_cost_total, v_profit_total
  ) returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round((v_item ->> 'qty')::numeric, 3);
    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid and shop_id = v_shop.id;

    v_calc := calc_gst_profit(v_qty, v_product.sell_price, v_product.buy_price, v_product.gst_rate, v_shop.gst_inclusive);

    insert into public.order_items (
      shop_id, order_id, product_id,
      product_name_snapshot, unit_snapshot,
      qty, unit_sell_price, unit_buy_price,
      gst_rate, taxable_amount, gst_amount, line_total, profit_amount
    ) values (
      v_shop.id, v_order_id, v_product.id,
      v_product.name, v_product.unit,
      v_qty, v_product.sell_price, v_product.buy_price,
      v_product.gst_rate, (v_calc ->> 'taxable')::numeric, (v_calc ->> 'gst')::numeric,
      (v_calc ->> 'line_total')::numeric, (v_calc ->> 'profit')::numeric
    );

    v_new_stock := v_product.stock_qty - v_qty;
    update public.products set stock_qty = v_new_stock where id = v_product.id;

    insert into public.stock_movements (
      shop_id, product_id, movement_type, qty_change, stock_after,
      unit_cost, ref_type, ref_id, note
    ) values (
      v_shop.id, v_product.id, 'online_order', -v_qty, v_new_stock,
      v_product.buy_price, 'order', v_order_id, v_order_number
    );
  end loop;

  insert into public.alerts (shop_id, alert_type, severity, title_key, payload, ref_type, ref_id)
  values (
    v_shop.id, 'new_order', 'info', 'alerts.newOrder',
    jsonb_build_object(
      'order_number', v_order_number,
      'customer_name', trim(p_customer_name),
      'total_amount', v_subtotal,
      'payment_method', p_payment_method
    ),
    'order', v_order_id
  );

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'total_amount', v_subtotal,
    'payment_status', 'unpaid',
    'payment_method', p_payment_method,
    'upi_id', v_shop.upi_id,
    'upi_payee_name', coalesce(v_shop.upi_payee_name, v_shop.name),
    'idempotent_replay', false
  );
end;
$$;

revoke all on function place_customer_order(text, uuid, text, text, fulfillment_type, text, order_payment_method, jsonb, text)
  from public, anon, authenticated;
grant execute on function place_customer_order(text, uuid, text, text, fulfillment_type, text, order_payment_method, jsonb, text)
  to service_role;
