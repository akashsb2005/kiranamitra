-- 0023_admin_login_approvals.sql
-- Device-approval gate for Platform Admin Portal:
-- Unknown devices cannot enter /admin (even with the correct password!) until
-- an already-authenticated Primary Admin explicitly approves the request.

create table if not exists public.admin_trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_hash text not null unique,
  label text not null default 'Trusted Device',
  ip text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

create index if not exists idx_admin_trusted_user
  on public.admin_trusted_devices (user_id);

alter table public.admin_trusted_devices enable row level security;
-- No direct client policies: accessed strictly via server-side service_role guard.

create table if not exists public.admin_login_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  request_token_hash text not null unique,
  ip text,
  user_agent text,
  device_label text not null default 'Unknown Device',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'denied', 'consumed', 'expired')),
  trust_device boolean not null default false,
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  resolved_at timestamptz
);

create index if not exists idx_admin_login_req_status_created
  on public.admin_login_requests (status, created_at desc);

alter table public.admin_login_requests enable row level security;
-- No direct client policies: accessed strictly via server-side service_role guard.

-- Optional: live updates for open Admin Portal tabs (RLS blocks non-admin clients completely)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.admin_login_requests;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
