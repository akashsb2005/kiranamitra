-- ==============================================================================
-- Kirana SaaS PWA — Migration 0010:
--   1. Multi-price batch tracking (same product, different purchase/sell lots)
--   2. Atomic Walk-In Outgoing Stock (record_stock_out) for non-smartphone customers
--   3. Automatic FIFO bill payment settlement inside record_udhaar_payment
--   4. Exact batch cost / FIFO blended profit inside create_counter_bill
-- Backward-compatible additive migration.
-- ==============================================================================

-- 1. Multi-price lot columns on stock_batches
alter table stock_batches
  add column if not exists batch_sell_price numeric(12,2) check (batch_sell_price is null or batch_sell_price >= 0),
  add column if not exists batch_label text;

-- Track which exact lot was sold on each bill item (optional)
alter table bill_items
  add column if not exists batch_id uuid references stock_batches(id) on delete set null;

-- 2. Upgraded record_stock_in: keeps each lot's own buy/sell price & label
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
  p_gst_rate numeric default null,
  p_batch_label text default null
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
  v_lot_sell numeric(12,2);
  v_label text;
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

  v_lot_sell := case when p_sell_price is not null and p_sell_price >= 0 then round(p_sell_price, 2) else v_product.sell_price end;
  v_label := coalesce(
    nullif(trim(coalesce(p_batch_label, '')), ''),
    'Buy ₹' || round(p_unit_cost, 2)::text || ' · Sell ₹' || round(v_lot_sell, 2)::text
  );

  insert into public.stock_batches (
    shop_id, product_id, supplier_id, batch_no, batch_label,
    qty_received, qty_remaining, unit_cost, batch_sell_price, expiry_date,
    notes, client_request_id, received_by
  ) values (
    p_shop_id, p_product_id, p_supplier_id,
    nullif(trim(coalesce(p_batch_no, '')), ''),
    v_label,
    p_qty, p_qty, p_unit_cost, v_lot_sell, p_expiry_date,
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
    coalesce(nullif(trim(coalesce(p_notes, '')), ''), v_label), v_user_id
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

-- 3. New Atomic Outgoing Stock RPC (for walk-in customers without smartphones, damage, wastage, internal use)
create or replace function record_stock_out(
  p_shop_id uuid,
  p_product_id uuid,
  p_qty numeric,
  p_reason text default 'walk_in_sale', -- 'walk_in_sale' | 'damaged' | 'expired' | 'internal_use' | 'return_to_supplier' | 'other'
  p_batch_id uuid default null,
  p_unit_sell_price numeric default null,
  p_payment_mode text default 'cash', -- 'cash' | 'upi' | 'udhaar' | 'none'
  p_customer_id uuid default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_shop public.shops%rowtype;
  v_product public.products%rowtype;
  v_chosen_batch public.stock_batches%rowtype;
  v_batch record;
  v_rem numeric(12,3) := round(coalesce(p_qty, 0), 3);
  v_take numeric(12,3);
  v_actual_cost numeric(12,2) := 0;
  v_qty_costed numeric(12,3) := 0;
  v_unit_sell numeric(12,2);
  v_unit_cost_eff numeric(12,2);
  v_calc jsonb;
  v_new_stock numeric(12,3);
  v_seq bigint;
  v_bill_number text;
  v_bill_id uuid;
  v_customer public.customers%rowtype;
  v_new_bal numeric(12,2);
  v_movement_type stock_movement_type;
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;
  if v_rem <= 0 then
    raise exception 'INVALID_QUANTITY';
  end if;

  select * into v_shop from public.shops where id = p_shop_id;
  select * into v_product
  from public.products
  where id = p_product_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'PRODUCT_NOT_FOUND';
  end if;

  -- Specific batch depletion vs FIFO depletion (calculates EXACT lot cost!)
  if p_batch_id is not null then
    select * into v_chosen_batch
    from public.stock_batches
    where id = p_batch_id and product_id = p_product_id and shop_id = p_shop_id
    for update;

    if not found then
      raise exception 'BATCH_NOT_FOUND';
    end if;

    v_take := least(v_chosen_batch.qty_remaining, v_rem);
    update public.stock_batches
    set qty_remaining = greatest(0, qty_remaining - v_take)
    where id = v_chosen_batch.id;

    v_actual_cost := round(v_chosen_batch.unit_cost * v_rem, 2);
    v_qty_costed := v_rem;
    v_unit_sell := coalesce(
      case when p_unit_sell_price is not null and p_unit_sell_price >= 0 then round(p_unit_sell_price, 2) else null end,
      v_chosen_batch.batch_sell_price,
      v_product.sell_price
    );
  else
    for v_batch in
      select id, qty_remaining, unit_cost
      from public.stock_batches
      where product_id = p_product_id and shop_id = p_shop_id and qty_remaining > 0
      order by expiry_date asc nulls last, created_at asc
      for update
    loop
      exit when v_rem <= 0;
      v_take := least(v_batch.qty_remaining, v_rem);
      update public.stock_batches
      set qty_remaining = qty_remaining - v_take
      where id = v_batch.id;
      v_actual_cost := v_actual_cost + round(v_take * v_batch.unit_cost, 2);
      v_qty_costed := v_qty_costed + v_take;
      v_rem := v_rem - v_take;
    end loop;

    if v_rem > 0 then
      v_actual_cost := v_actual_cost + round(v_rem * v_product.buy_price, 2);
      v_qty_costed := v_qty_costed + v_rem;
    end if;

    v_unit_sell := case
      when p_unit_sell_price is not null and p_unit_sell_price >= 0 then round(p_unit_sell_price, 2)
      else v_product.sell_price
    end;
  end if;

  v_unit_cost_eff := case when v_qty_costed > 0 then round(v_actual_cost / v_qty_costed, 2) else v_product.buy_price end;
  v_new_stock := v_product.stock_qty - round(p_qty, 3);

  update public.products set stock_qty = v_new_stock where id = p_product_id;

  v_movement_type := case when p_reason = 'walk_in_sale' then 'sale'::stock_movement_type else 'adjustment'::stock_movement_type end;

  -- If walk-in sale with cash/upi/udhaar, record a proper Bill + Payment / Udhaar entry automatically!
  if p_reason = 'walk_in_sale' and p_payment_mode in ('cash', 'upi', 'udhaar') then
    if p_payment_mode = 'udhaar' and p_customer_id is null then
      raise exception 'CUSTOMER_REQUIRED_FOR_UDHAAR';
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

    v_calc := calc_gst_profit(round(p_qty, 3), v_unit_sell, v_unit_cost_eff, v_product.gst_rate, v_shop.gst_inclusive);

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
      subtotal, discount_amount, gst_total, total_amount,
      paid_amount, udhaar_amount, cost_total, profit_total,
      status, offline_created, billed_at, synced_at, notes, created_by
    ) values (
      p_shop_id, v_bill_number, gen_random_uuid(), p_customer_id,
      p_payment_mode::payment_method,
      case when p_payment_mode = 'udhaar' then 'unpaid'::payment_status else 'paid'::payment_status end,
      (v_calc ->> 'line_total')::numeric, 0, (v_calc ->> 'gst')::numeric, (v_calc ->> 'line_total')::numeric,
      case when p_payment_mode = 'udhaar' then 0 else (v_calc ->> 'line_total')::numeric end,
      case when p_payment_mode = 'udhaar' then (v_calc ->> 'line_total')::numeric else 0 end,
      (v_calc ->> 'line_cost')::numeric, (v_calc ->> 'profit')::numeric,
      'completed', false, now(), now(),
      coalesce(nullif(trim(coalesce(p_note, '')), ''), 'Walk-in stock out'), v_user_id
    ) returning id into v_bill_id;

    insert into public.bill_items (
      shop_id, bill_id, product_id, batch_id,
      product_name_snapshot, unit_snapshot,
      qty, unit_sell_price, unit_buy_price,
      gst_rate, taxable_amount, gst_amount,
      line_total, line_cost, profit_amount
    ) values (
      p_shop_id, v_bill_id, v_product.id, p_batch_id,
      v_product.name, v_product.unit,
      round(p_qty, 3), v_unit_sell, v_unit_cost_eff,
      v_product.gst_rate, (v_calc ->> 'taxable')::numeric, (v_calc ->> 'gst')::numeric,
      (v_calc ->> 'line_total')::numeric, (v_calc ->> 'line_cost')::numeric, (v_calc ->> 'profit')::numeric
    );

    if p_payment_mode in ('cash', 'upi') then
      insert into public.payment_transactions (
        shop_id, bill_id, provider, method, amount, status, confirmed_by
      ) values (
        p_shop_id, v_bill_id,
        case when p_payment_mode = 'upi' then 'manual_upi' else 'cash' end,
        p_payment_mode, (v_calc ->> 'line_total')::numeric, 'confirmed', v_user_id
      );
    else
      v_new_bal := round(v_customer.udhaar_balance + (v_calc ->> 'line_total')::numeric, 2);
      update public.customers set udhaar_balance = v_new_bal where id = p_customer_id;
      insert into public.udhaar_ledger (
        shop_id, customer_id, entry_type, amount, balance_after,
        bill_id, note, created_by
      ) values (
        p_shop_id, p_customer_id, 'debit_sale', (v_calc ->> 'line_total')::numeric, v_new_bal,
        v_bill_id, 'Walk-in ' || v_bill_number, v_user_id
      );
    end if;
  end if;

  insert into public.stock_movements (
    shop_id, product_id, batch_id, movement_type,
    qty_change, stock_after, unit_cost, ref_type, ref_id, note, created_by
  ) values (
    p_shop_id, p_product_id, p_batch_id, v_movement_type,
    -round(p_qty, 3), v_new_stock, v_unit_cost_eff,
    case when v_bill_id is not null then 'bill' else 'stock_out' end,
    coalesce(v_bill_id, p_product_id),
    coalesce(nullif(trim(coalesce(p_note, '')), ''), 'Stock out: ' || p_reason),
    v_user_id
  );

  if v_new_stock <= v_product.low_stock_level then
    if not exists (
      select 1 from public.alerts
      where shop_id = p_shop_id and alert_type = 'low_stock' and ref_id = p_product_id and resolved_at is null
    ) then
      insert into public.alerts (shop_id, alert_type, severity, title_key, payload, ref_type, ref_id)
      values (
        p_shop_id, 'low_stock', 'warning', 'alerts.lowStock',
        jsonb_build_object('product_name', v_product.name, 'stock_qty', v_new_stock, 'unit', v_product.unit),
        'product', p_product_id
      );
    end if;
  end if;

  return jsonb_build_object(
    'product_id', p_product_id,
    'stock_after', v_new_stock,
    'bill_id', v_bill_id,
    'bill_number', v_bill_number,
    'effective_cost', v_unit_cost_eff,
    'total_amount', case when v_calc is not null then (v_calc ->> 'line_total')::numeric else 0 end,
    'profit_amount', case when v_calc is not null then (v_calc ->> 'profit')::numeric else 0 end
  );
end;
$$;

-- 4. Upgraded record_udhaar_payment: ALSO auto-settles oldest unpaid/partial bills (FIFO)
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
  v_remaining numeric(12,2);
  v_new_balance numeric(12,2);
  v_entry_id uuid;
  v_bill record;
  v_apply numeric(12,2);
  v_settled_count int := 0;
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
  update public.customers set udhaar_balance = v_new_balance where id = p_customer_id;

  insert into public.udhaar_ledger (
    shop_id, customer_id, entry_type, amount, balance_after,
    payment_mode, note, client_entry_id, created_by
  ) values (
    p_shop_id, p_customer_id, 'credit_payment', v_amount, v_new_balance,
    p_payment_mode, nullif(trim(coalesce(p_note, '')), ''), p_client_entry_id, v_user_id
  ) returning id into v_entry_id;

  -- Record payment transaction audit row
  insert into public.payment_transactions (
    shop_id, provider, method, amount, status, confirmed_by, raw_payload
  ) values (
    p_shop_id,
    case when p_payment_mode = 'upi' then 'manual_upi' else 'cash' end,
    p_payment_mode, v_amount, 'confirmed', v_user_id,
    jsonb_build_object('customer_id', p_customer_id, 'udhaar_entry_id', v_entry_id)
  );

  -- Auto-settle oldest open unpaid/partial bills for this customer
  v_remaining := v_amount;
  for v_bill in
    select id, paid_amount, udhaar_amount, total_amount
    from public.bills
    where shop_id = p_shop_id
      and customer_id = p_customer_id
      and status = 'completed'
      and udhaar_amount > 0
    order by billed_at asc
    for update
  loop
    exit when v_remaining <= 0;
    v_apply := least(v_bill.udhaar_amount, v_remaining);
    update public.bills
    set paid_amount = round(paid_amount + v_apply, 2),
        udhaar_amount = round(udhaar_amount - v_apply, 2),
        payment_status = case
          when round(udhaar_amount - v_apply, 2) <= 0 then 'paid'::payment_status
          else 'partial'::payment_status
        end
    where id = v_bill.id;
    v_remaining := round(v_remaining - v_apply, 2);
    v_settled_count := v_settled_count + 1;
  end loop;

  return jsonb_build_object(
    'entry_id', v_entry_id,
    'balance_after', v_new_balance,
    'bills_settled', v_settled_count,
    'idempotent_replay', false
  );
end;
$$;

-- 5. Upgraded create_counter_bill: supports per-item batch_id & exact FIFO blended cost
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
  v_batch_id uuid;
  v_chosen_batch public.stock_batches%rowtype;
  v_qty numeric(12,3);
  v_unit_sell numeric(12,2);
  v_unit_buy numeric(12,2);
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
  v_blended_cost numeric(12,2);
  v_batch record;
  v_take numeric(12,3);
  v_customer public.customers%rowtype;
  v_new_balance numeric(12,2);
  v_billed_ts timestamptz := coalesce(p_billed_at, now());
begin
  if not is_shop_member(p_shop_id) then raise exception 'FORBIDDEN'; end if;
  if not shop_is_writable(p_shop_id) then raise exception 'SUBSCRIPTION_READ_ONLY'; end if;
  if p_client_bill_id is null then raise exception 'MISSING_CLIENT_BILL_ID'; end if;

  select * into v_existing from public.bills where shop_id = p_shop_id and client_bill_id = p_client_bill_id;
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
  if not found then raise exception 'SHOP_NOT_FOUND'; end if;

  if p_customer_id is not null then
    select * into v_customer from public.customers where id = p_customer_id and shop_id = p_shop_id for update;
    if not found then raise exception 'CUSTOMER_NOT_FOUND'; end if;
  end if;

  -- First pass: compute authoritative totals & validate stock
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round(coalesce((v_item ->> 'qty')::numeric, 0), 3);
    if v_qty <= 0 then raise exception 'INVALID_ITEM_QTY'; end if;

    select * into v_product from public.products where id = (v_item ->> 'product_id')::uuid and shop_id = p_shop_id for update;
    if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
    if not v_shop.allow_negative_stock and v_product.stock_qty < v_qty then
      raise exception 'INSUFFICIENT_STOCK:%', v_product.name;
    end if;

    v_batch_id := nullif(v_item ->> 'batch_id', '')::uuid;
    v_unit_buy := v_product.buy_price;
    v_unit_sell := v_product.sell_price;

    if v_batch_id is not null then
      select * into v_chosen_batch from public.stock_batches
      where id = v_batch_id and product_id = v_product.id and shop_id = p_shop_id;
      if found then
        v_unit_buy := v_chosen_batch.unit_cost;
        v_unit_sell := coalesce(v_chosen_batch.batch_sell_price, v_product.sell_price);
      end if;
    end if;

    if (v_item ->> 'unit_sell_price') is not null and (v_item ->> 'unit_sell_price')::numeric >= 0 then
      v_unit_sell := round((v_item ->> 'unit_sell_price')::numeric, 2);
    end if;

    v_calc := calc_gst_profit(v_qty, v_unit_sell, v_unit_buy, v_product.gst_rate, v_shop.gst_inclusive);
    v_subtotal := v_subtotal + (v_calc ->> 'line_total')::numeric;
    v_gst_total := v_gst_total + (v_calc ->> 'gst')::numeric;
    v_cost_total := v_cost_total + (v_calc ->> 'line_cost')::numeric;
    v_profit_total := v_profit_total + (v_calc ->> 'profit')::numeric;
  end loop;

  if v_discount > v_subtotal then v_discount := v_subtotal; end if;
  v_total := round(v_subtotal - v_discount, 2);
  v_profit_total := round(v_profit_total - v_discount, 2);

  if p_payment_method = 'udhaar' then
    v_paid := 0; v_udhaar := v_total;
  elsif p_payment_method = 'split' then
    v_paid := round(greatest(0, least(coalesce(p_paid_amount, 0), v_total)), 2);
    v_udhaar := round(v_total - v_paid, 2);
  else
    v_paid := v_total; v_udhaar := 0;
  end if;

  if v_udhaar > 0 and p_customer_id is null then raise exception 'CUSTOMER_REQUIRED_FOR_UDHAAR'; end if;
  v_pay_status := case when v_udhaar = 0 then 'paid'::payment_status when v_paid > 0 then 'partial'::payment_status else 'unpaid'::payment_status end;

  insert into public.shop_counters (shop_id, next_bill_seq, next_order_seq) values (p_shop_id, 1, 1) on conflict (shop_id) do nothing;
  update public.shop_counters set next_bill_seq = next_bill_seq + 1 where shop_id = p_shop_id returning next_bill_seq - 1 into v_seq;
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

  -- Second pass: deplete chosen batch (or FIFO with exact blended cost) & insert bill_items
  v_cost_total := 0;
  v_profit_total := 0;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round((v_item ->> 'qty')::numeric, 3);
    v_batch_id := nullif(v_item ->> 'batch_id', '')::uuid;
    select * into v_product from public.products where id = (v_item ->> 'product_id')::uuid and shop_id = p_shop_id;

    v_blended_cost := 0;
    v_unit_sell := v_product.sell_price;

    if v_batch_id is not null then
      select * into v_chosen_batch from public.stock_batches
      where id = v_batch_id and product_id = v_product.id and shop_id = p_shop_id for update;
      if found then
        update public.stock_batches set qty_remaining = greatest(0, qty_remaining - v_qty) where id = v_chosen_batch.id;
        v_unit_buy := v_chosen_batch.unit_cost;
        v_unit_sell := coalesce(v_chosen_batch.batch_sell_price, v_product.sell_price);
      else
        v_unit_buy := v_product.buy_price;
      end if;
    else
      v_remaining_to_fifo := v_qty;
      for v_batch in
        select id, qty_remaining, unit_cost from public.stock_batches
        where product_id = v_product.id and shop_id = p_shop_id and qty_remaining > 0
        order by expiry_date asc nulls last, created_at asc for update
      loop
        exit when v_remaining_to_fifo <= 0;
        v_take := least(v_batch.qty_remaining, v_remaining_to_fifo);
        update public.stock_batches set qty_remaining = qty_remaining - v_take where id = v_batch.id;
        v_blended_cost := v_blended_cost + round(v_take * v_batch.unit_cost, 2);
        v_remaining_to_fifo := v_remaining_to_fifo - v_take;
      end loop;
      if v_remaining_to_fifo > 0 then
        v_blended_cost := v_blended_cost + round(v_remaining_to_fifo * v_product.buy_price, 2);
      end if;
      v_unit_buy := round(v_blended_cost / v_qty, 2);
    end if;

    if (v_item ->> 'unit_sell_price') is not null and (v_item ->> 'unit_sell_price')::numeric >= 0 then
      v_unit_sell := round((v_item ->> 'unit_sell_price')::numeric, 2);
      if coalesce((v_item ->> 'update_product_price')::boolean, false) then
        update public.products set sell_price = v_unit_sell where id = v_product.id;
      end if;
    end if;

    v_calc := calc_gst_profit(v_qty, v_unit_sell, v_unit_buy, v_product.gst_rate, v_shop.gst_inclusive);
    v_cost_total := v_cost_total + (v_calc ->> 'line_cost')::numeric;
    v_profit_total := v_profit_total + (v_calc ->> 'profit')::numeric;

    insert into public.bill_items (
      shop_id, bill_id, product_id, batch_id,
      product_name_snapshot, unit_snapshot,
      qty, unit_sell_price, unit_buy_price,
      gst_rate, taxable_amount, gst_amount,
      line_total, line_cost, profit_amount
    ) values (
      p_shop_id, v_bill_id, v_product.id, v_batch_id,
      v_product.name, v_product.unit,
      v_qty, v_unit_sell, v_unit_buy,
      v_product.gst_rate, (v_calc ->> 'taxable')::numeric, (v_calc ->> 'gst')::numeric,
      (v_calc ->> 'line_total')::numeric, (v_calc ->> 'line_cost')::numeric, (v_calc ->> 'profit')::numeric
    );

    v_new_stock := v_product.stock_qty - v_qty;
    update public.products set stock_qty = v_new_stock where id = v_product.id;

    insert into public.stock_movements (
      shop_id, product_id, batch_id, movement_type,
      qty_change, stock_after, unit_cost, ref_type, ref_id, created_by
    ) values (
      p_shop_id, v_product.id, v_batch_id, 'sale',
      -v_qty, v_new_stock, v_unit_buy, 'bill', v_bill_id, v_user_id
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

  -- Persist exact FIFO-blended cost & profit on bill header
  update public.bills
  set cost_total = round(v_cost_total, 2),
      profit_total = round(v_profit_total - v_discount, 2)
  where id = v_bill_id;

  if v_paid > 0 then
    insert into public.payment_transactions (shop_id, bill_id, provider, method, amount, status, confirmed_by)
    values (
      p_shop_id, v_bill_id,
      case when p_payment_method = 'upi' then 'manual_upi' else 'cash' end,
      case when p_payment_method = 'upi' then 'upi' else 'cash' end,
      v_paid, 'confirmed', v_user_id
    );
  end if;

  if v_udhaar > 0 then
    v_new_balance := round(v_customer.udhaar_balance + v_udhaar, 2);
    update public.customers set udhaar_balance = v_new_balance where id = p_customer_id;
    insert into public.udhaar_ledger (shop_id, customer_id, entry_type, amount, balance_after, bill_id, note, created_by)
    values (p_shop_id, p_customer_id, 'debit_sale', v_udhaar, v_new_balance, v_bill_id, 'Bill ' || v_bill_number, v_user_id);
  end if;

  return jsonb_build_object(
    'bill_id', v_bill_id,
    'bill_number', v_bill_number,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'gst_total', v_gst_total,
    'total_amount', v_total,
    'profit_total', round(v_profit_total - v_discount, 2),
    'paid_amount', v_paid,
    'udhaar_amount', v_udhaar,
    'idempotent_replay', false
  );
end;
$$;
