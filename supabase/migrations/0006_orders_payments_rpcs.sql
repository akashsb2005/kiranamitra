-- ==============================================================================
-- Kirana SaaS PWA — Migration 0006: QR Ordering & Payment RPCs (Phase 3)
-- NEVER marks an order paid on upi://pay open. Only explicit owner/staff
-- confirmation (or future signed gateway webhook) sets payment_status = 'paid'.
-- ==============================================================================

-- 1. Place Public Customer Order (service_role only — called from rate-limited API)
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
  v_subtotal numeric(12,2) := 0;
  v_cost_total numeric(12,2) := 0;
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

  -- Idempotency check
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

  -- Validate products, stock availability & compute authoritative totals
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

    -- Always enforce stock availability on public QR orders
    if v_product.stock_qty < v_qty then
      raise exception 'OUT_OF_STOCK:%', v_product.name;
    end if;

    v_subtotal := v_subtotal + round(v_qty * v_product.sell_price, 2);
    v_cost_total := v_cost_total + round(v_qty * v_product.buy_price, 2);
  end loop;

  -- Find or create lightweight customer record (no login required)
  insert into public.customers (shop_id, name, phone, address)
  values (
    v_shop.id,
    trim(p_customer_name),
    trim(p_customer_phone),
    nullif(trim(coalesce(p_delivery_address, '')), '')
  )
  on conflict (shop_id, phone) do update
    set name = excluded.name
  returning id into v_customer_id;

  -- Atomic order number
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
    status, subtotal, total_amount, cost_total
  ) values (
    v_shop.id, v_order_number, p_client_request_id, v_customer_id,
    trim(p_customer_name), trim(p_customer_phone), p_fulfillment_type,
    nullif(trim(coalesce(p_delivery_address, '')), ''),
    nullif(trim(coalesce(p_note, '')), ''),
    p_payment_method, 'unpaid', v_provider,
    'pending', v_subtotal, v_subtotal, v_cost_total
  ) returning id into v_order_id;

  -- Insert order_items and reserve stock atomically
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := round((v_item ->> 'qty')::numeric, 3);
    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid and shop_id = v_shop.id;

    insert into public.order_items (
      shop_id, order_id, product_id,
      product_name_snapshot, unit_snapshot,
      qty, unit_sell_price, unit_buy_price, line_total
    ) values (
      v_shop.id, v_order_id, v_product.id,
      v_product.name, v_product.unit,
      v_qty, v_product.sell_price, v_product.buy_price,
      round(v_qty * v_product.sell_price, 2)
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

  -- Push live alert for Realtime owner notification + chime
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

-- 2. Confirm Order Payment (owner or authorized staff explicitly verifies Cash/UPI)
create or replace function confirm_order_payment(
  p_shop_id uuid,
  p_order_id uuid,
  p_payment_ref text default null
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
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;

  select * into v_shop from public.shops where id = p_shop_id;
  if not is_shop_owner(p_shop_id) and not v_shop.staff_can_confirm_payment then
    raise exception 'FORBIDDEN_OWNER_ONLY';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if v_order.payment_status = 'paid' then
    return jsonb_build_object('order_id', p_order_id, 'payment_status', 'paid', 'already_paid', true);
  end if;

  update public.orders
  set payment_status = 'paid',
      payment_ref = nullif(trim(coalesce(p_payment_ref, '')), ''),
      paid_confirmed_at = now(),
      paid_confirmed_by = v_user_id
  where id = p_order_id;

  insert into public.payment_transactions (
    shop_id, order_id, provider, provider_txn_id, method, amount, status, confirmed_by
  ) values (
    p_shop_id, p_order_id, v_order.payment_provider,
    nullif(trim(coalesce(p_payment_ref, '')), ''),
    v_order.payment_method::text,
    v_order.total_amount,
    'confirmed',
    v_user_id
  );

  return jsonb_build_object('order_id', p_order_id, 'payment_status', 'paid', 'already_paid', false);
end;
$$;

-- 3. Order Status Transition (restores reserved stock on reject/cancel)
create or replace function transition_order_status(
  p_shop_id uuid,
  p_order_id uuid,
  p_next_status order_status
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders%rowtype;
  v_oi record;
  v_new_stock numeric(12,3);
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if v_order.status = p_next_status then
    return jsonb_build_object('order_id', p_order_id, 'status', p_next_status);
  end if;

  -- Prevent invalid transitions from terminal states
  if v_order.status in ('completed', 'rejected', 'cancelled') then
    raise exception 'INVALID_STATUS_TRANSITION';
  end if;

  update public.orders set status = p_next_status where id = p_order_id;

  -- Restore reserved stock when rejected or cancelled
  if p_next_status in ('rejected', 'cancelled') then
    for v_oi in
      select * from public.order_items where order_id = p_order_id and product_id is not null
    loop
      update public.products
      set stock_qty = stock_qty + v_oi.qty
      where id = v_oi.product_id
      returning stock_qty into v_new_stock;

      insert into public.stock_movements (
        shop_id, product_id, movement_type, qty_change, stock_after,
        ref_type, ref_id, note, created_by
      ) values (
        p_shop_id, v_oi.product_id, 'online_order_cancel', v_oi.qty, v_new_stock,
        'order', p_order_id, p_next_status::text || ' ' || v_order.order_number, v_user_id
      );
    end loop;
  end if;

  return jsonb_build_object('order_id', p_order_id, 'status', p_next_status);
end;
$$;

