-- ==============================================================================
-- Kirana SaaS PWA — Migration 0015: Offline / Phone / Walk-in Orders in /orders
-- Lets shop owner/staff take orders for customers WITHOUT smartphones (phone call
-- or walk-in at the shop) inside the EXACT same orders -> GST -> stock -> dual-bill
-- -> udhaar ledger pipeline as online QR orders.
-- ==============================================================================

alter table public.orders
  add column if not exists order_source text not null default 'qr'
    check (order_source in ('qr', 'phone', 'walk_in'));

create or replace function create_manual_order(
  p_shop_id uuid,
  p_client_request_id uuid,
  p_order_source text,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_fulfillment_type fulfillment_type,
  p_delivery_address text,
  p_payment_method order_payment_method,
  p_mark_paid boolean,
  p_items jsonb,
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
  v_new_stock numeric(12,3);
  v_source text;
  v_provider text;
  v_payment_status payment_status;
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;

  select * into v_shop from public.shops where id = p_shop_id;
  if not found then
    raise exception 'SHOP_NOT_FOUND';
  end if;

  v_source := case when p_order_source in ('phone', 'walk_in') then p_order_source else 'phone' end;

  -- Idempotency check
  if p_client_request_id is not null then
    select * into v_existing
    from public.orders
    where shop_id = p_shop_id and client_request_id = p_client_request_id;
    if found then
      return jsonb_build_object(
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'total_amount', v_existing.total_amount,
        'idempotent_replay', true
      );
    end if;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_ORDER';
  end if;

  -- Lock & validate every active product (works even if hidden from QR catalog)
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round(coalesce((v_item ->> 'qty')::numeric, 0), 3);
    if v_qty <= 0 or v_qty > 1000 then
      raise exception 'INVALID_ITEM_QTY';
    end if;

    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
      and shop_id = p_shop_id
      and is_active = true
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND';
    end if;

    if not coalesce(v_shop.allow_negative_stock, false) and v_product.stock_qty < v_qty then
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

  -- Link existing customer or create/upsert by (shop_id, phone)
  if p_customer_id is not null then
    select id, coalesce(udhaar_balance, 0)
      into v_customer_id, v_prev_balance
    from public.customers
    where id = p_customer_id and shop_id = p_shop_id;
  end if;

  if v_customer_id is null then
    insert into public.customers (shop_id, name, phone, address)
    values (
      p_shop_id,
      trim(p_customer_name),
      trim(p_customer_phone),
      nullif(trim(coalesce(p_delivery_address, '')), '')
    )
    on conflict (shop_id, phone) do update
      set name = excluded.name,
          address = coalesce(nullif(trim(excluded.address), ''), public.customers.address)
    returning id, coalesce(udhaar_balance, 0)
      into v_customer_id, v_prev_balance;
  end if;

  -- Atomic order number sequence
  insert into public.shop_counters (shop_id, next_bill_seq, next_order_seq)
  values (p_shop_id, 1, 1)
  on conflict (shop_id) do nothing;

  update public.shop_counters
  set next_order_seq = next_order_seq + 1
  where shop_id = p_shop_id
  returning next_order_seq - 1 into v_seq;

  v_order_number := 'ORD-' || lpad(v_seq::text, 4, '0');
  v_provider := case
    when p_payment_method::text = 'upi' then 'manual_upi'
    when p_payment_method::text = 'udhaar' then 'udhaar'
    else 'cash'
  end;
  -- Never allow marking an Udhaar (Pay Later) order paid at creation
  v_payment_status := case
    when p_payment_method::text <> 'udhaar' and coalesce(p_mark_paid, false) then 'paid'::payment_status
    else 'unpaid'::payment_status
  end;

  insert into public.orders (
    shop_id, order_number, client_request_id, customer_id,
    customer_name, customer_phone, fulfillment_type, delivery_address, note,
    payment_method, payment_status, payment_provider,
    paid_confirmed_at, paid_confirmed_by,
    order_source, status, subtotal, gst_total, total_amount, cost_total, profit_total
  ) values (
    p_shop_id, v_order_number, p_client_request_id, v_customer_id,
    trim(p_customer_name), trim(p_customer_phone), p_fulfillment_type,
    nullif(trim(coalesce(p_delivery_address, '')), ''),
    nullif(trim(coalesce(p_note, '')), ''),
    p_payment_method, v_payment_status, v_provider,
    case when v_payment_status = 'paid' then now() else null end,
    case when v_payment_status = 'paid' then v_user_id else null end,
    v_source, 'accepted', v_subtotal, v_gst_total, v_subtotal, v_cost_total, v_profit_total
  ) returning id into v_order_id;

  -- Insert order_items and deduct stock atomically (no double deduction on bill generation)
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round((v_item ->> 'qty')::numeric, 3);
    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid and shop_id = p_shop_id;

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
      p_shop_id, v_order_id, v_product.id,
      v_product.name, v_product.unit,
      v_qty, v_product.sell_price, v_product.buy_price,
      v_product.gst_rate, (v_calc ->> 'taxable')::numeric, (v_calc ->> 'gst')::numeric,
      (v_calc ->> 'line_total')::numeric, (v_calc ->> 'profit')::numeric
    );

    v_new_stock := v_product.stock_qty - v_qty;
    update public.products set stock_qty = v_new_stock where id = v_product.id;

    insert into public.stock_movements (
      shop_id, product_id, movement_type, qty_change, stock_after,
      unit_cost, ref_type, ref_id, note, created_by
    ) values (
      p_shop_id, v_product.id, 'online_order', -v_qty, v_new_stock,
      v_product.buy_price, 'order', v_order_id,
      upper(v_source) || ' ' || v_order_number, v_user_id
    );

    if v_new_stock <= v_product.low_stock_level then
      insert into public.alerts (shop_id, alert_type, severity, title_key, payload, ref_type, ref_id)
      values (
        p_shop_id, 'low_stock', 'warning', 'alerts.lowStock',
        jsonb_build_object('product_name', v_product.name, 'stock_qty', v_new_stock),
        'product', v_product.id
      );
    end if;
  end loop;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'customer_id', v_customer_id,
    'previous_balance', v_prev_balance,
    'subtotal', v_subtotal,
    'gst_total', v_gst_total,
    'total_amount', v_subtotal,
    'profit_total', v_profit_total,
    'payment_status', v_payment_status,
    'payment_method', p_payment_method,
    'order_source', v_source,
    'idempotent_replay', false
  );
end;
$$;

revoke all on function create_manual_order(uuid, uuid, text, uuid, text, text, fulfillment_type, text, order_payment_method, boolean, jsonb, text)
  from public, anon;
grant execute on function create_manual_order(uuid, uuid, text, uuid, text, text, fulfillment_type, text, order_payment_method, boolean, jsonb, text)
  to authenticated;
