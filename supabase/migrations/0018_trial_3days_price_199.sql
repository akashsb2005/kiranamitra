-- ==============================================================================
-- Kirana SaaS PWA — Migration 0018:
-- 1. Extend main free trial duration from 10 minutes -> 3 days
-- 2. Update default subscription fee from ₹299/month -> ₹199/month
--    ("Only ₹6/day — even less than a cup of tea!")
-- ==============================================================================

-- 1. Default trial duration for all newly created shops = 3 days
alter table public.shops
  alter column trial_ends_at set default (now() + interval '3 days');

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
    now() + interval '3 days'
  ) returning id into v_shop_id;

  insert into public.shop_counters (shop_id) values (v_shop_id);

  insert into public.shop_members (shop_id, user_id, role, is_active)
  values (v_shop_id, v_user_id, 'owner', true);

  update public.profiles
  set preferred_locale = v_locale
  where id = v_user_id;

  insert into public.audit_logs (shop_id, actor_id, action, entity_type, entity_id, meta)
  values (
    v_shop_id, v_user_id, 'shop.created', 'shop', v_shop_id::text,
    jsonb_build_object('slug', lower(trim(p_slug)))
  );

  return v_shop_id;
end;
$$;

-- 2. Update platform subscription price from ₹299 -> ₹199
alter table public.platform_settings
  alter column price_inr set default 199;

update public.platform_settings
set price_inr = 199,
    updated_at = now()
where id = 'default';
