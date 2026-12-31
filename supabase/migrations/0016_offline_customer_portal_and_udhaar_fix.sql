-- ==============================================================================
-- Kirana SaaS PWA — Migration 0016:
-- 1. Auto-assign unique Customer Portal @username to EVERY customer (including
--    offline walk-in, phone order, and manually added Udhaar customers)
-- 2. Backfill @username for all existing customers missing one
-- 3. Fix convert_order_to_bill bug (public.udhaar_ledger, NOT udhaar_ledger_entries)
-- 4. Performance indexes for lowest-latency /udhaar & Customer 360° lookups
-- 5. Enable Supabase Realtime on customers & udhaar_ledger for live balances
-- ==============================================================================

-- 1. Collision-safe unique username generator per shop (e.g. ramesh_9845)
create or replace function generate_customer_username(
  p_shop_id uuid,
  p_name text,
  p_phone text,
  p_exclude_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_name text;
  v_digits text;
  v_suffix text;
  v_base text;
  v_candidate text;
  v_try int := 0;
begin
  v_clean_name := left(regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]', '', 'g'), 12);
  if v_clean_name = '' then
    v_clean_name := 'cust';
  end if;

  v_digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_suffix := case when length(v_digits) >= 4 then right(v_digits, 4) else '1001' end;

  v_base := v_clean_name || '_' || v_suffix;
  v_candidate := v_base;

  loop
    exit when not exists (
      select 1
      from public.customers c
      where c.shop_id = p_shop_id
        and lower(c.username) = lower(v_candidate)
        and (p_exclude_id is null or c.id <> p_exclude_id)
    );
    v_try := v_try + 1;
    v_candidate := v_base || '_' || v_try::text;
    if v_try > 999 then
      v_candidate := v_base || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
      exit;
    end if;
  end loop;

  return v_candidate;
end;
$$;

-- 2. Trigger: EVERY customer added (QR, Phone, Walk-in, Udhaar, API) automatically
--    receives a unique Customer Portal @username immediately.
create or replace function trg_customers_ensure_username()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.username is null or btrim(new.username) = '' then
    new.username := generate_customer_username(new.shop_id, new.name, new.phone, new.id);
  else
    new.username := lower(btrim(new.username));
  end if;
  return new;
end;
$$;

drop trigger if exists trg_customers_auto_username on public.customers;
create trigger trg_customers_auto_username
  before insert or update on public.customers
  for each row execute function trg_customers_ensure_username();

-- 3. Backfill @username for ALL existing customers missing one
do $$
declare
  v_row record;
begin
  for v_row in
    select id, shop_id, name, phone
    from public.customers
    where username is null or btrim(username) = ''
    order by created_at asc
  loop
    update public.customers
    set username = generate_customer_username(v_row.shop_id, v_row.name, v_row.phone, v_row.id)
    where id = v_row.id;
  end loop;
end $$;

-- 4. Fix convert_order_to_bill to insert into public.udhaar_ledger
--    (Fixes "relation public.udhaar_ledger_entries does not exist" on Pay Later orders)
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
  v_source_label text;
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
  v_source_label := case coalesce(v_order.order_source, 'qr')
    when 'phone' then 'Phone order'
    when 'walk_in' then 'Walk-in order'
    else 'Online QR order'
  end;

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
    'completed', false, now(), now(), v_source_label || ' ' || v_order.order_number, v_user_id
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

    insert into public.udhaar_ledger (
      shop_id, customer_id, entry_type, amount, balance_after,
      payment_mode, bill_id, order_id, note, created_by
    ) values (
      p_shop_id, v_order.customer_id, 'debit_sale', v_udhaar_amount, v_new_balance,
      null, v_bill_id, v_order.id, v_source_label || ' ' || v_order.order_number || ' (' || v_bill_number || ')', v_user_id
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

-- 5. Performance indexes for instant /udhaar & Customer 360° lookups
create index if not exists idx_customers_shop_active_bal
  on public.customers (shop_id, udhaar_balance desc)
  where is_active = true;

create index if not exists idx_bills_shop_customer_date
  on public.bills (shop_id, customer_id, billed_at desc)
  where customer_id is not null;

create index if not exists idx_orders_shop_customer_date
  on public.orders (shop_id, customer_id, created_at desc)
  where customer_id is not null;

create index if not exists idx_orders_shop_phone_date
  on public.orders (shop_id, customer_phone, created_at desc);

-- 6. Enable Realtime on customers & udhaar_ledger so Udhaar balances stay live
do $$
begin
  alter publication supabase_realtime add table public.customers;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.udhaar_ledger;
exception when duplicate_object then null;
end $$;
