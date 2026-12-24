-- ==============================================================================
-- Kirana SaaS PWA — Migration 0005: Billing & Udhaar Atomic RPCs (Phase 2)
-- Server-side pricing/cost snapshots, FIFO batch depletion, idempotent offline
-- sync via client_bill_id / client_entry_id, and atomic udhaar balance ledger.
-- ==============================================================================

-- 1. Create Counter Bill (supports offline sync idempotency)
create or replace function create_counter_bill(
  p_shop_id uuid,
  p_client_bill_id uuid,
  p_items jsonb, -- [{"product_id": uuid, "qty": numeric}] OR loose/custom? Server reads prices by product_id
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
  v_line_total numeric(12,2);
  v_line_cost numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_cost_total numeric(12,2) := 0;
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

  -- Idempotency check (safe offline queue replay)
  select * into v_existing
  from public.bills
  where shop_id = p_shop_id and client_bill_id = p_client_bill_id;

  if found then
    return jsonb_build_object(
      'bill_id', v_existing.id,
      'bill_number', v_existing.bill_number,
      'total_amount', v_existing.total_amount,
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

  -- Validate customer if provided / required for udhaar
  if p_customer_id is not null then
    select * into v_customer
    from public.customers
    where id = p_customer_id and shop_id = p_shop_id
    for update;
    if not found then
      raise exception 'CUSTOMER_NOT_FOUND';
    end if;
  end if;

  -- First pass: compute authoritative subtotal & cost from DB products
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

    v_subtotal := v_subtotal + round(v_qty * v_product.sell_price, 2);
    v_cost_total := v_cost_total + round(v_qty * v_product.buy_price, 2);
  end loop;

  if v_discount > v_subtotal then
    v_discount := v_subtotal;
  end if;

  v_total := round(v_subtotal - v_discount, 2);

  -- Compute paid vs udhaar split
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

  -- Atomic per-shop sequential bill number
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
    subtotal, discount_amount, total_amount, paid_amount, udhaar_amount, cost_total,
    status, offline_created, billed_at, synced_at, notes, created_by
  ) values (
    p_shop_id, v_bill_number, p_client_bill_id, p_customer_id,
    p_payment_method, v_pay_status,
    v_subtotal, v_discount, v_total, v_paid, v_udhaar, v_cost_total,
    'completed', coalesce(p_offline_created, false), v_billed_ts, now(),
    nullif(trim(coalesce(p_notes, '')), ''), v_user_id
  ) returning id into v_bill_id;

  -- Second pass: insert bill_items, decrement stock atomically + FIFO batches
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round((v_item ->> 'qty')::numeric, 3);
    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
      and shop_id = p_shop_id;

    v_line_total := round(v_qty * v_product.sell_price, 2);
    v_line_cost := round(v_qty * v_product.buy_price, 2);

    insert into public.bill_items (
      shop_id, bill_id, product_id,
      product_name_snapshot, unit_snapshot,
      qty, unit_sell_price, unit_buy_price, line_total, line_cost
    ) values (
      p_shop_id, v_bill_id, v_product.id,
      v_product.name, v_product.unit,
      v_qty, v_product.sell_price, v_product.buy_price, v_line_total, v_line_cost
    );

    -- FIFO deplete stock batches (soonest expiry first)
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
      update public.stock_batches
      set qty_remaining = qty_remaining - v_take
      where id = v_batch.id;
      v_remaining_to_fifo := v_remaining_to_fifo - v_take;
    end loop;

    v_new_stock := v_product.stock_qty - v_qty;
    update public.products
    set stock_qty = v_new_stock
    where id = v_product.id;

    insert into public.stock_movements (
      shop_id, product_id, movement_type,
      qty_change, stock_after, unit_cost, ref_type, ref_id, created_by
    ) values (
      p_shop_id, v_product.id, 'sale',
      -v_qty, v_new_stock, v_product.buy_price, 'bill', v_bill_id, v_user_id
    );

    -- Raise low-stock alert if threshold crossed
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

  -- Record payment transaction if money was collected at counter
  if v_paid > 0 then
    insert into public.payment_transactions (
      shop_id, bill_id, provider, method, amount, status, confirmed_by
    ) values (
      p_shop_id,
      v_bill_id,
      case when p_payment_method = 'upi' then 'manual_upi' else 'cash' end,
      case when p_payment_method = 'upi' then 'upi' else 'cash' end,
      v_paid,
      'confirmed',
      v_user_id
    );
  end if;

  -- Debit customer's udhaar ledger atomically
  if v_udhaar > 0 then
    v_new_balance := round(v_customer.udhaar_balance + v_udhaar, 2);
    update public.customers
    set udhaar_balance = v_new_balance
    where id = p_customer_id;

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
    'total_amount', v_total,
    'paid_amount', v_paid,
    'udhaar_amount', v_udhaar,
    'idempotent_replay', false
  );
end;
$$;

-- 2. Void Counter Bill (owner-only, restores stock & reverses udhaar)
create or replace function void_counter_bill(
  p_shop_id uuid,
  p_bill_id uuid,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_bill public.bills%rowtype;
  v_bi record;
  v_new_stock numeric(12,3);
  v_customer public.customers%rowtype;
  v_new_bal numeric(12,2);
begin
  if not is_shop_owner(p_shop_id) then
    raise exception 'FORBIDDEN_OWNER_ONLY';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;

  select * into v_bill
  from public.bills
  where id = p_bill_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'BILL_NOT_FOUND';
  end if;
  if v_bill.status = 'voided' then
    return jsonb_build_object('bill_id', p_bill_id, 'already_voided', true);
  end if;

  update public.bills set status = 'voided' where id = p_bill_id;

  for v_bi in
    select * from public.bill_items where bill_id = p_bill_id and product_id is not null
  loop
    update public.products
    set stock_qty = stock_qty + v_bi.qty
    where id = v_bi.product_id
    returning stock_qty into v_new_stock;

    insert into public.stock_movements (
      shop_id, product_id, movement_type, qty_change, stock_after,
      ref_type, ref_id, note, created_by
    ) values (
      p_shop_id, v_bi.product_id, 'return', v_bi.qty, v_new_stock,
      'bill_void', p_bill_id, coalesce(nullif(trim(p_reason), ''), 'Voided ' || v_bill.bill_number), v_user_id
    );
  end loop;

  if v_bill.udhaar_amount > 0 and v_bill.customer_id is not null then
    select * into v_customer
    from public.customers
    where id = v_bill.customer_id
    for update;

    v_new_bal := round(v_customer.udhaar_balance - v_bill.udhaar_amount, 2);
    update public.customers set udhaar_balance = v_new_bal where id = v_bill.customer_id;

    insert into public.udhaar_ledger (
      shop_id, customer_id, entry_type, amount, balance_after,
      bill_id, note, created_by
    ) values (
      p_shop_id, v_bill.customer_id, 'adjustment_credit', v_bill.udhaar_amount, v_new_bal,
      p_bill_id, 'Voided ' || v_bill.bill_number, v_user_id
    );
  end if;

  insert into public.audit_logs (shop_id, actor_id, action, entity_type, entity_id, meta)
  values (p_shop_id, v_user_id, 'bill.voided', 'bill', p_bill_id::text, jsonb_build_object('reason', p_reason));

  return jsonb_build_object('bill_id', p_bill_id, 'status', 'voided');
end;
$$;

-- 3. Record Udhaar Part/Full Payment (idempotent)
create or replace function record_udhaar_payment(
  p_shop_id uuid,
  p_customer_id uuid,
  p_amount numeric,
  p_payment_mode text default 'cash',
  p_note text default null,
  p_client_entry_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing public.udhaar_ledger%rowtype;
  v_customer public.customers%rowtype;
  v_amount numeric(12,2) := round(coalesce(p_amount, 0), 2);
  v_new_balance numeric(12,2);
  v_entry_id uuid;
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;
  if v_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;
  if p_payment_mode not in ('cash', 'upi') then
    raise exception 'INVALID_PAYMENT_MODE';
  end if;

  if p_client_entry_id is not null then
    select * into v_existing
    from public.udhaar_ledger
    where shop_id = p_shop_id and client_entry_id = p_client_entry_id;
    if found then
      return jsonb_build_object(
        'entry_id', v_existing.id,
        'balance_after', v_existing.balance_after,
        'idempotent_replay', true
      );
    end if;
  end if;

  select * into v_customer
  from public.customers
  where id = p_customer_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;

  v_new_balance := round(v_customer.udhaar_balance - v_amount, 2);

  update public.customers
  set udhaar_balance = v_new_balance
  where id = p_customer_id;

  insert into public.udhaar_ledger (
    shop_id, customer_id, entry_type, amount, balance_after,
    payment_mode, note, client_entry_id, created_by
  ) values (
    p_shop_id, p_customer_id, 'credit_payment', v_amount, v_new_balance,
    p_payment_mode, nullif(trim(coalesce(p_note, '')), ''), p_client_entry_id, v_user_id
  ) returning id into v_entry_id;

  return jsonb_build_object(
    'entry_id', v_entry_id,
    'balance_after', v_new_balance,
    'idempotent_replay', false
  );
end;
$$;

-- 4. Add Opening Udhaar / Manual Debit or Credit Adjustment
create or replace function record_udhaar_adjustment(
  p_shop_id uuid,
  p_customer_id uuid,
  p_entry_type udhaar_entry_type,
  p_amount numeric,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_customer public.customers%rowtype;
  v_amount numeric(12,2) := round(coalesce(p_amount, 0), 2);
  v_delta numeric(12,2);
  v_new_balance numeric(12,2);
  v_entry_id uuid;
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;
  if v_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  select * into v_customer
  from public.customers
  where id = p_customer_id and shop_id = p_shop_id
  for update;
  if not found then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;

  if p_entry_type in ('debit_sale', 'adjustment_debit') then
    v_delta := v_amount;
  else
    v_delta := -v_amount;
  end if;

  v_new_balance := round(v_customer.udhaar_balance + v_delta, 2);
  update public.customers set udhaar_balance = v_new_balance where id = p_customer_id;

  insert into public.udhaar_ledger (
    shop_id, customer_id, entry_type, amount, balance_after, note, created_by
  ) values (
    p_shop_id, p_customer_id, p_entry_type, v_amount, v_new_balance,
    nullif(trim(coalesce(p_note, '')), ''), v_user_id
  ) returning id into v_entry_id;

  return jsonb_build_object('entry_id', v_entry_id, 'balance_after', v_new_balance);
end;
$$;

