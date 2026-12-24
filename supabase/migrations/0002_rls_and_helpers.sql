-- ==============================================================================
-- Kirana SaaS PWA — Migration 0002: Security Helpers & Row-Level Security (RLS)
-- Strictly isolates every shop's data and enforces read-only mode on unpaid plans.
-- ==============================================================================

-- Helper: Platform Admin
create or replace function is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.is_platform_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- Helper: Active member of a shop (owner or staff)
create or replace function is_shop_member(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_platform_admin() or exists (
    select 1
    from public.shop_members sm
    where sm.shop_id = p_shop_id
      and sm.user_id = auth.uid()
      and sm.is_active = true
  );
$$;

-- Helper: Active owner of a shop
create or replace function is_shop_owner(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_platform_admin() or exists (
    select 1
    from public.shop_members sm
    where sm.shop_id = p_shop_id
      and sm.user_id = auth.uid()
      and sm.role = 'owner'
      and sm.is_active = true
  );
$$;

-- Helper: Is shop allowed to mutate data (trial valid OR subscription active/grace)?
create or replace function shop_is_writable(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_platform_admin() or exists (
    select 1
    from public.shops s
    where s.id = p_shop_id
      and s.is_active = true
      and (
        (s.subscription_status = 'trialing' and now() <= s.trial_ends_at)
        or (
          s.subscription_status = 'active'
          and (
            s.current_period_end is null
            or now() <= s.current_period_end + interval '2 days'
            or (s.grace_until is not null and now() <= s.grace_until)
          )
        )
        or (s.grace_until is not null and now() <= s.grace_until)
      )
  );
$$;

-- Enable RLS on ALL tables
alter table profiles enable row level security;
alter table shops enable row level security;
alter table shop_counters enable row level security;
alter table shop_members enable row level security;
alter table categories enable row level security;
alter table suppliers enable row level security;
alter table products enable row level security;
alter table stock_batches enable row level security;
alter table stock_movements enable row level security;
alter table customers enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table bills enable row level security;
alter table bill_items enable row level security;
alter table payment_transactions enable row level security;
alter table udhaar_ledger enable row level security;
alter table subscription_events enable row level security;
alter table iot_devices enable row level security;
alter table iot_readings enable row level security;
alter table alerts enable row level security;
alter table rate_limits enable row level security;
alter table audit_logs enable row level security;

-- profiles
create policy profiles_select_own on profiles
  for select using (id = auth.uid() or is_platform_admin());
create policy profiles_update_own on profiles
  for update using (id = auth.uid() or is_platform_admin())
  with check (
    (id = auth.uid() and is_platform_admin = (select p.is_platform_admin from profiles p where p.id = auth.uid()))
    or is_platform_admin()
  );

-- shops
create policy shops_select_member on shops
  for select using (is_shop_member(id));
create policy shops_update_owner on shops
  for update using (is_shop_owner(id))
  with check (is_shop_owner(id));
-- Creation goes through create_shop_with_owner() RPC.

-- shop_counters (internal, RPC only)
create policy shop_counters_admin_only on shop_counters
  for all using (is_platform_admin());

-- shop_members
create policy shop_members_select on shop_members
  for select using (is_shop_member(shop_id));
create policy shop_members_insert_owner on shop_members
  for insert with check (is_shop_owner(shop_id) and shop_is_writable(shop_id));
create policy shop_members_update_owner on shop_members
  for update using (is_shop_owner(shop_id))
  with check (is_shop_owner(shop_id));
create policy shop_members_delete_owner on shop_members
  for delete using (is_shop_owner(shop_id));

-- categories
create policy categories_select on categories
  for select using (is_shop_member(shop_id));
create policy categories_insert on categories
  for insert with check (is_shop_member(shop_id) and shop_is_writable(shop_id));
create policy categories_update on categories
  for update using (is_shop_member(shop_id) and shop_is_writable(shop_id))
  with check (is_shop_member(shop_id) and shop_is_writable(shop_id));
create policy categories_delete on categories
  for delete using (is_shop_owner(shop_id) and shop_is_writable(shop_id));

-- suppliers
create policy suppliers_select on suppliers
  for select using (is_shop_member(shop_id));
create policy suppliers_insert on suppliers
  for insert with check (is_shop_member(shop_id) and shop_is_writable(shop_id));
create policy suppliers_update on suppliers
  for update using (is_shop_member(shop_id) and shop_is_writable(shop_id))
  with check (is_shop_member(shop_id) and shop_is_writable(shop_id));
create policy suppliers_delete on suppliers
  for delete using (is_shop_owner(shop_id) and shop_is_writable(shop_id));

-- products
create policy products_select on products
  for select using (is_shop_member(shop_id));
create policy products_insert on products
  for insert with check (is_shop_member(shop_id) and shop_is_writable(shop_id));
create policy products_update on products
  for update using (is_shop_member(shop_id) and shop_is_writable(shop_id))
  with check (is_shop_member(shop_id) and shop_is_writable(shop_id));
create policy products_delete on products
  for delete using (is_shop_owner(shop_id) and shop_is_writable(shop_id));

-- stock_batches (writes via atomic record_stock_in RPC)
create policy stock_batches_select on stock_batches
  for select using (is_shop_member(shop_id));

-- stock_movements (immutable audit ledger, writes via RPC only)
create policy stock_movements_select on stock_movements
  for select using (is_shop_member(shop_id));

-- customers
create policy customers_select on customers
  for select using (is_shop_member(shop_id));
create policy customers_insert on customers
  for insert with check (is_shop_member(shop_id) and shop_is_writable(shop_id));
create policy customers_update on customers
  for update using (is_shop_member(shop_id) and shop_is_writable(shop_id))
  with check (is_shop_member(shop_id) and shop_is_writable(shop_id));

-- orders / order_items (writes via RPCs only)
create policy orders_select on orders
  for select using (is_shop_member(shop_id));
create policy order_items_select on order_items
  for select using (is_shop_member(shop_id));

-- bills / bill_items (writes via atomic RPCs only)
create policy bills_select on bills
  for select using (is_shop_member(shop_id));
create policy bill_items_select on bill_items
  for select using (is_shop_member(shop_id));

-- payment_transactions (writes via RPC / service role webhooks only)
create policy payment_transactions_select on payment_transactions
  for select using (is_shop_member(shop_id));

-- udhaar_ledger (append-only, writes via RPC only)
create policy udhaar_ledger_select on udhaar_ledger
  for select using (is_shop_member(shop_id));

-- subscription_events (owner read, platform admin all)
create policy subscription_events_select on subscription_events
  for select using (is_platform_admin() or is_shop_owner(shop_id));

-- iot_devices (hide device_secret_hash via API projection; owner manages)
create policy iot_devices_select on iot_devices
  for select using (is_shop_member(shop_id));
create policy iot_devices_update_owner on iot_devices
  for update using (is_shop_owner(shop_id) and shop_is_writable(shop_id))
  with check (is_shop_owner(shop_id) and shop_is_writable(shop_id));
create policy iot_devices_delete_owner on iot_devices
  for delete using (is_shop_owner(shop_id) and shop_is_writable(shop_id));

-- iot_readings
create policy iot_readings_select on iot_readings
  for select using (is_shop_member(shop_id));

-- alerts (members can read and mark read)
create policy alerts_select on alerts
  for select using (is_shop_member(shop_id));
create policy alerts_update on alerts
  for update using (is_shop_member(shop_id))
  with check (is_shop_member(shop_id));

-- rate_limits (service role / RPC only)
create policy rate_limits_deny_all on rate_limits
  for all using (false);

-- audit_logs
create policy audit_logs_select on audit_logs
  for select using (is_platform_admin() or is_shop_owner(shop_id));

-- Enable Realtime on live tables
alter publication supabase_realtime add table orders;
alter publication supabase_realtime add table alerts;
alter publication supabase_realtime add table iot_devices;

