-- ==============================================================================
-- Kirana SaaS PWA — Migration 0012: Admin-Only Platform Payment Settings & UPI QR
-- Only platform admins (is_platform_admin = true) can insert/update/delete.
-- Authenticated shop owners can read so they see the live admin UPI QR & ID when renewing.
-- ==============================================================================

create table if not exists public.platform_settings (
  id text primary key default 'default' check (id = 'default'),
  upi_id text,
  upi_payee_name text not null default 'KiranaMitra',
  whatsapp_phone text,
  qr_image_url text,
  price_inr numeric(10, 2) not null default 299 check (price_inr > 0),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

drop policy if exists platform_settings_read on public.platform_settings;
create policy platform_settings_read on public.platform_settings
  for select using (auth.role() = 'authenticated');

drop policy if exists platform_settings_admin_write on public.platform_settings;
create policy platform_settings_admin_write on public.platform_settings
  for all using (is_platform_admin())
  with check (is_platform_admin());

-- Dedicated public-read storage bucket for admin's official UPI QR image
-- (writes are enforced server-side strictly for platform admins via service_role)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'platform-assets',
  'platform-assets',
  true,
  1048576, -- 1 MB max
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists platform_assets_public_read on storage.objects;
create policy platform_assets_public_read on storage.objects
  for select using (bucket_id = 'platform-assets');

-- Seed singleton row cleanly
insert into public.platform_settings (id, upi_id, upi_payee_name, price_inr)
values ('default', 'bagojiakash75@oksbi', 'KiranaMitra', 299)
on conflict (id) do nothing;
