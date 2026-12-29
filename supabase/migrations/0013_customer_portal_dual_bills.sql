-- ==============================================================================
-- Kirana SaaS PWA — Migration 0013: Customer Portal Accounts, Pay Later (Udhaar)
-- & Dual Bills (Shareable Customer Bill + Private Owner Profit Bill)
-- ==============================================================================

-- 1. Allow 'udhaar' (Pay Later / Ledger) on customer QR orders
alter type order_payment_method add value if not exists 'udhaar';

-- 2. Customer portal account fields on existing customers table
alter table public.customers
  add column if not exists username text,
  add column if not exists email text,
  add column if not exists password_hash text,
  add column if not exists registered_at timestamptz;

create unique index if not exists idx_customers_shop_username
  on public.customers (shop_id, lower(username))
  where username is not null;

-- 3. Balance snapshot columns on bills (so Customer Bill always shows Previous + This Bill)
alter table public.bills
  add column if not exists previous_balance numeric(12, 2) not null default 0,
  add column if not exists new_balance numeric(12, 2) not null default 0;

-- 4. Expose gst_rate (NOT buy_price/profit!) in public_shop_catalog so storefront
--    can show accurate live GST preview before placing an order.
drop view if exists public.public_shop_catalog;
create view public.public_shop_catalog as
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
  p.gst_rate,
  p.mrp,
  p.image_url,
  (p.stock_qty > 0) as in_stock
from public.products p
join public.shops s on s.id = p.shop_id
where p.is_active = true
  and p.show_in_catalog = true
  and s.is_active = true;

-- 5. Updated convert_order_to_bill:
--    - Auto-marks order as 'completed'
--    - Computes exact GST, cost & profit per item (no double stock deduction!)
--    - Snapshots previous_balance & new_balance on the bill
--    - If payment_method = 'udhaar' & unpaid, atomically updates customer's udhaar_balance
--      and appends a 'debit_sale' entry in udhaar_ledger_entries!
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
  v_customer public.customers%rowtype;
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
  v_prev_balance numeric(12,2) := 0;
  v_new_balance numeric(12,2) := 0;
  v_bill_payment_method payment_method;
  v_bill_payment_status payment_status;
  v_paid_amount numeric(12,2) := 0;
  v_udhaar_amount numeric(12,2) := 0;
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

  -- Idempotent: return existing bill without double-charging udhaar ledger
  if v_order.bill_id is not null then
    select * into v_existing_bill from public.bills where id = v_order.bill_id;
    if found then
      return jsonb_build_object(
        'bill_id', v_existing_bill.id,
        'bill_number', v_existing_bill.bill_number,
        'subtotal', v_existing_bill.subtotal,
        'discount_amount', v_existing_bill.discount_amount,
        'gst_total', v_existing_bill.gst_total,
        'total_amount', v_existing_bill.total_amount,
        'cost_total', v_existing_bill.cost_total,
        'profit_total', v_existing_bill.profit_total,
        'previous_balance', v_existing_bill.previous_balance,
        'new_balance', v_existing_bill.new_balance,
        'already_exists', true
      );
    end if;
  end if;

  -- Lock customer row to read authoritative previous udhaar balance
  if v_order.customer_id is not null then
    select * into v_customer
    from public.customers
    where id = v_order.customer_id and shop_id = p_shop_id
    for update;
    if found then
      v_prev_balance := coalesce(v_customer.udhaar_balance, 0);
    end if;
  end if;

  -- Compute GST & profit for every order item using authoritative snapshots
  for v_oi in select * from public.order_items where order_id = p_order_id
  loop
    select coalesce(gst_rate, 0) into v_gst_rate from public.products where id = v_oi.product_id;
    v_gst_rate := coalesce(v_gst_rate, v_oi.gst_rate, 0);
    v_calc := calc_gst_profit(
      v_oi.qty,
      v_oi.unit_sell_price,
      v_oi.unit_buy_price,
      v_gst_rate,
      v_shop.gst_inclusive
    );

    update public.order_items
    set gst_rate = v_gst_rate,
        taxable_amount = (v_calc ->> 'taxable')::numeric,
        gst_amount = (v_calc ->> 'gst')::numeric,
        line_total = (v_calc ->> 'line_total')::numeric,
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

  -- Map payment method & balance impact
  if v_order.payment_method::text = 'udhaar' then
    v_bill_payment_method := 'udhaar'::payment_method;
    if v_order.payment_status = 'paid' then
      v_bill_payment_status := 'paid'::payment_status;
      v_paid_amount := v_total;
      v_udhaar_amount := 0;
      v_new_balance := v_prev_balance;
    else
      v_bill_payment_status := 'unpaid'::payment_status;
      v_paid_amount := 0;
      v_udhaar_amount := v_total;
      v_new_balance := round(v_prev_balance + v_total, 2);
    end if;
  elsif v_order.payment_method::text = 'upi' then
    v_bill_payment_method := 'upi'::payment_method;
    v_bill_payment_status := case when v_order.payment_status = 'paid' then 'paid'::payment_status else 'unpaid'::payment_status end;
    v_paid_amount := case when v_order.payment_status = 'paid' then v_total else 0 end;
    v_udhaar_amount := 0;
    v_new_balance := v_prev_balance;
  else
    v_bill_payment_method := 'cash'::payment_method;
    v_bill_payment_status := case when v_order.payment_status = 'paid' then 'paid'::payment_status else 'unpaid'::payment_status end;
    v_paid_amount := case when v_order.payment_status = 'paid' then v_total else 0 end;
    v_udhaar_amount := 0;
    v_new_balance := v_prev_balance;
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
    shop_id, bill_number, client_bill_id, customer_id, order_id,
    payment_method, payment_status,
    subtotal, discount_amount, gst_total, total_amount,
    paid_amount, udhaar_amount, previous_balance, new_balance,
    cost_total, profit_total,
    status, offline_created, billed_at, synced_at, notes, created_by
  ) values (
    p_shop_id, v_bill_number, gen_random_uuid(), v_order.customer_id, v_order.id,
    v_bill_payment_method, v_bill_payment_status,
    v_subtotal, v_discount, v_gst_total, v_total,
    v_paid_amount, v_udhaar_amount, v_prev_balance, v_new_balance,
    v_cost_total, v_profit_total,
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

  -- If Pay Later (Udhaar), atomically update customer ledger balance right now
  if v_udhaar_amount > 0 and v_order.customer_id is not null then
    update public.customers
    set udhaar_balance = v_new_balance,
        updated_at = now()
    where id = v_order.customer_id and shop_id = p_shop_id;
 
    insert into public.udhaar_ledger_entries (
      shop_id, customer_id, entry_type, amount, balance_after,
      payment_mode, bill_id, order_id, note, created_by
    ) values (
      p_shop_id, v_order.customer_id, 'debit_sale', v_udhaar_amount, v_new_balance,
      null, v_bill_id, v_order.id, 'Online order ' || v_order.order_number || ' (' || v_bill_number || ')', v_user_id
    );
  end if;

  update public.orders
  set bill_id = v_bill_id,
      status = 'completed',
      gst_total = v_gst_total,
      profit_total = v_profit_total,
      cost_total = v_cost_total,
      total_amount = v_total,
      updated_at = now()
  where id = p_order_id;

  return jsonb_build_object(
    'bill_id', v_bill_id,
    'bill_number', v_bill_number,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'gst_total', v_gst_total,
    'total_amount', v_total,
    'cost_total', v_cost_total,
    'profit_total', v_profit_total,
    'previous_balance', v_prev_balance,
    'new_balance', v_new_balance,
    'already_exists', false
  );
end;
$$;

-- 6. Updated place_customer_order: supports 'udhaar' (Pay Later) + optional customer_id/email
drop function if exists place_customer_order(text, uuid, text, text, fulfillment_type, text, order_payment_method, jsonb, text);

create or replace function place_customer_order(
  p_shop_slug text,
  p_client_request_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_fulfillment_type fulfillment_type,
  p_delivery_address text,
  p_payment_method order_payment_method,
  p_items jsonb,
  p_note text default null,
  p_customer_id uuid default null,
  p_customer_email text default null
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
  v_prev_balance numeric(12,2) := 0;
  v_customer_username text;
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
        'subtotal', v_existing.subtotal,
        'gst_total', coalesce(v_existing.gst_total, 0),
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

    v_calc := calc_gst_profit(
      v_qty,
      v_product.sell_price,
      v_product.buy_price,
      v_product.gst_rate,
      v_shop.gst_inclusive
    );
    v_subtotal := v_subtotal + (v_calc ->> 'line_total')::numeric;
    v_gst_total := v_gst_total + (v_calc ->> 'gst')::numeric;
    v_cost_total := v_cost_total + (v_calc ->> 'line_cost')::numeric;
    v_profit_total := v_profit_total + (v_calc ->> 'profit')::numeric;
  end loop;

  -- Link registered customer_id if provided & belongs to this shop, else upsert by phone
  if p_customer_id is not null then
    select id, coalesce(udhaar_balance, 0), username
      into v_customer_id, v_prev_balance, v_customer_username
    from public.customers
    where id = p_customer_id and shop_id = v_shop.id;
  end if;

  if v_customer_id is null then
    insert into public.customers (shop_id, name, phone, email, address)
    values (
      v_shop.id,
      trim(p_customer_name),
      trim(p_customer_phone),
      nullif(trim(coalesce(p_customer_email, '')), ''),
      nullif(trim(coalesce(p_delivery_address, '')), '')
    )
    on conflict (shop_id, phone) do update
      set name = excluded.name,
          email = coalesce(nullif(trim(excluded.email), ''), public.customers.email),
          address = coalesce(nullif(trim(excluded.address), ''), public.customers.address)
    returning id, coalesce(udhaar_balance, 0), username
      into v_customer_id, v_prev_balance, v_customer_username;
  end if;

  insert into public.shop_counters (shop_id, next_bill_seq, next_order_seq)
  values (v_shop.id, 1, 1)
  on conflict (shop_id) do nothing;

  update public.shop_counters
  set next_order_seq = next_order_seq + 1
  where shop_id = v_shop.id
  returning next_order_seq - 1 into v_seq;

  v_order_number := 'ORD-' || lpad(v_seq::text, 4, '0');
  v_provider := case
    when p_payment_method::text = 'upi' then 'manual_upi'
    when p_payment_method::text = 'udhaar' then 'udhaar'
    else 'cash'
  end;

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

    v_calc := calc_gst_profit(
      v_qty,
      v_product.sell_price,
      v_product.buy_price,
      v_product.gst_rate,
      v_shop.gst_inclusive
    );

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
    'customer_id', v_customer_id,
    'customer_username', v_customer_username,
    'previous_balance', v_prev_balance,
    'subtotal', v_subtotal,
    'gst_total', v_gst_total,
    'total_amount', v_subtotal,
    'payment_status', 'unpaid',
    'payment_method', p_payment_method,
    'upi_id', v_shop.upi_id,
    'upi_payee_name', coalesce(v_shop.upi_payee_name, v_shop.name),
    'idempotent_replay', false
  );
end;
$$;

revoke all on function place_customer_order(text, uuid, text, text, fulfillment_type, text, order_payment_method, jsonb, text, uuid, text)
  from public, anon, authenticated;
grant execute on function place_customer_order(text, uuid, text, text, fulfillment_type, text, order_payment_method, jsonb, text, uuid, text)
  to service_role;
