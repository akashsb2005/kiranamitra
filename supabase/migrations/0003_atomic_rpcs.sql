-- ==============================================================================
-- Kirana SaaS PWA — Migration 0003: Atomic RPC Functions
-- Guarantees server-side price/total computation, row-locked stock updates,
-- idempotency for offline billing sync, and subscription write guards.
-- ==============================================================================

-- 1. Create Shop + Owner + 10-minute Trial
create or replace function create_shop_with_owner(
  p_name text,
  p_slug text,
  p_phone text,
  p_default_locale text default 'en',
  p_name_local text default null,
  p_address text default null,
  p_city text default null,
  p_pincode text default null,
  p_upi_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_shop_id uuid;
  v_locale text := case when p_default_locale in ('en', 'kn') then p_default_locale else 'en' end;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  if length(trim(p_name)) < 2 then
    raise exception 'INVALID_SHOP_NAME';
  end if;

  insert into public.shops (
    name,
    name_local,
    slug,
    phone,
    default_locale,
    address,
    city,
    pincode,
    upi_id,
    upi_payee_name,
    subscription_status,
    trial_ends_at
  ) values (
    trim(p_name),
    nullif(trim(coalesce(p_name_local, '')), ''),
    lower(trim(p_slug)),
    trim(p_phone),
    v_locale,
    nullif(trim(coalesce(p_address, '')), ''),
    nullif(trim(coalesce(p_city, '')), ''),
    nullif(trim(coalesce(p_pincode, '')), ''),
    nullif(trim(coalesce(p_upi_id, '')), ''),
    trim(p_name),
    'trialing',
    now() + interval '10 minutes'
  ) returning id into v_shop_id;

  insert into public.shop_counters (shop_id) values (v_shop_id);

  insert into public.shop_members (shop_id, user_id, role, is_active)
  values (v_shop_id, v_user_id, 'owner', true);

  update public.profiles
  set preferred_locale = v_locale
  where id = v_user_id;

  insert into public.audit_logs (shop_id, actor_id, action, entity_type, entity_id, meta)
  values (v_shop_id, v_user_id, 'shop.created', 'shop', v_shop_id::text, jsonb_build_object('slug', lower(trim(p_slug))));

  return v_shop_id;
end;
$$;

-- 2. Atomic Incoming Stock (Batch + Expiry + Movement + Optional Buy Price Update)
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
  p_client_request_id uuid default null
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

  -- Idempotency check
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

  -- Lock product row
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
      buy_price = case when p_update_buy_price then p_unit_cost else buy_price end
  where id = p_product_id;

  insert into public.stock_movements (
    shop_id, product_id, batch_id, movement_type,
    qty_change, stock_after, unit_cost, ref_type, ref_id, note, created_by
  ) values (
    p_shop_id, p_product_id, v_batch_id, 'stock_in',
    p_qty, v_new_stock, p_unit_cost, 'stock_batch', v_batch_id,
    nullif(trim(coalesce(p_notes, '')), ''), v_user_id
  );

  -- Resolve open low-stock alerts if stock is now healthy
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

-- 3. Manual Stock Adjustment (Owner or Staff)
create or replace function adjust_stock(
  p_shop_id uuid,
  p_product_id uuid,
  p_qty_change numeric,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_product public.products%rowtype;
  v_new_stock numeric(12,3);
begin
  if not is_shop_member(p_shop_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not shop_is_writable(p_shop_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY';
  end if;
  if p_qty_change is null or p_qty_change = 0 then
    raise exception 'INVALID_QUANTITY';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id and shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'PRODUCT_NOT_FOUND';
  end if;

  v_new_stock := v_product.stock_qty + p_qty_change;

  update public.products
  set stock_qty = v_new_stock
  where id = p_product_id;

  insert into public.stock_movements (
    shop_id, product_id, movement_type,
    qty_change, stock_after, unit_cost, ref_type, ref_id, note, created_by
  ) values (
    p_shop_id, p_product_id, 'adjustment',
    p_qty_change, v_new_stock, v_product.buy_price, 'manual', p_product_id,
    nullif(trim(coalesce(p_note, '')), ''), v_user_id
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
  else
    update public.alerts
    set resolved_at = now(), is_read = true
    where shop_id = p_shop_id and alert_type = 'low_stock' and ref_id = p_product_id and resolved_at is null;
  end if;

  return jsonb_build_object('product_id', p_product_id, 'stock_after', v_new_stock);
end;
$$;

