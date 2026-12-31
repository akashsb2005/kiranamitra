-- ==============================================================================
-- Kirana SaaS PWA — Migration 0019: Web Push Subscriptions for Order Alerts
-- Stores owner/staff browser/PWA push endpoints so servers can wake up phones
-- & fire loud order notifications EVEN when the browser/PWA is completely closed.
-- ==============================================================================

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subs_shop_active
  on public.push_subscriptions (shop_id)
  where is_active = true;

alter table public.push_subscriptions enable row level security;

drop policy if exists push_subs_select on public.push_subscriptions;
create policy push_subs_select on public.push_subscriptions
  for select using (user_id = auth.uid() and is_shop_member(shop_id));

drop policy if exists push_subs_insert on public.push_subscriptions;
create policy push_subs_insert on public.push_subscriptions
  for insert with check (user_id = auth.uid() and is_shop_member(shop_id));

drop policy if exists push_subs_update on public.push_subscriptions;
create policy push_subs_update on public.push_subscriptions
  for update using (user_id = auth.uid() and is_shop_member(shop_id));

drop policy if exists push_subs_delete on public.push_subscriptions;
create policy push_subs_delete on public.push_subscriptions
  for delete using (user_id = auth.uid());
