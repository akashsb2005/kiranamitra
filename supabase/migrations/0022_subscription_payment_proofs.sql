-- 0022_subscription_payment_proofs.sql
-- Private in-app subscription renewal screenshot submissions (Shop Owner -> Platform Admin ONLY)

create table if not exists public.subscription_payment_proofs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  submitted_by uuid references auth.users(id) on delete set null,
  amount_inr numeric(10, 2) not null check (amount_inr > 0),
  utr_ref text,
  proof_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_sub_proofs_status_created
  on public.subscription_payment_proofs (status, created_at desc);

create index if not exists idx_sub_proofs_shop_created
  on public.subscription_payment_proofs (shop_id, created_at desc);

alter table public.subscription_payment_proofs enable row level security;

-- Shop members can view ONLY their own shop's renewal proofs
drop policy if exists "sub_proofs_select_own_shop" on public.subscription_payment_proofs;
create policy "sub_proofs_select_own_shop"
  on public.subscription_payment_proofs
  for select
  using (
    exists (
      select 1 from public.shop_members sm
      where sm.shop_id = subscription_payment_proofs.shop_id
        and sm.user_id = auth.uid()
        and sm.is_active = true
    )
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.is_platform_admin = true
    )
  );

-- Private storage bucket for admin-only renewal payment screenshots
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'renewal-proofs',
  'renewal-proofs',
  false,
  3145728,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 3145728,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];
