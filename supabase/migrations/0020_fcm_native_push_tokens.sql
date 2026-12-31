-- ==============================================================================
-- Kirana SaaS PWA — Migration 0020: Native Android / iOS FCM Push Tokens
-- Enables waking up the standalone Android APK (even when swiped completely OFF)
-- with a high-priority ringing notification via Firebase Cloud Messaging (FCM).
-- ==============================================================================

create table if not exists public.native_push_tokens (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null default 'android' check (platform in ('android', 'ios')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_native_push_shop_active
  on public.native_push_tokens (shop_id)
  where is_active = true;

alter table public.native_push_tokens enable row level security;

drop policy if exists native_push_select on public.native_push_tokens;
create policy native_push_select on public.native_push_tokens
  for select using (user_id = auth.uid() and is_shop_member(shop_id));

drop policy if exists native_push_insert on public.native_push_tokens;
create policy native_push_insert on public.native_push_tokens
  for insert with check (user_id = auth.uid() and is_shop_member(shop_id));

drop policy if exists native_push_update on public.native_push_tokens;
create policy native_push_update on public.native_push_tokens
  for update using (user_id = auth.uid() and is_shop_member(shop_id));

drop policy if exists native_push_delete on public.native_push_tokens;
create policy native_push_delete on public.native_push_tokens
  for delete using (user_id = auth.uid());
