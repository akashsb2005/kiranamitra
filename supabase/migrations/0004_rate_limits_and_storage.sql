-- ==============================================================================
-- Kirana SaaS PWA — Migration 0004: Rate Limits & Storage Bucket Policies
-- Note: Phase 2-5 RPCs (create_counter_bill, place_customer_order,
-- confirm_order_payment, record_udhaar_payment, ingest_iot_weight) will be added
-- in migrations 0005+ during their respective phases.
-- ==============================================================================

-- Atomic fixed-window rate limiter RPC (callable with service role)
create or replace function check_rate_limit(
  p_key text,
  p_max int,
  p_window_secs int
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.rate_limits%rowtype;
begin
  select * into v_row
  from public.rate_limits
  where key = p_key
  for update;

  if not found then
    insert into public.rate_limits (key, window_start, count)
    values (p_key, v_now, 1);
    return true;
  end if;

  if v_now - v_row.window_start >= make_interval(secs => p_window_secs) then
    update public.rate_limits
    set window_start = v_now, count = 1
    where key = p_key;
    return true;
  end if;

  if v_row.count >= p_max then
    return false;
  end if;

  update public.rate_limits
  set count = count + 1
  where key = p_key;
  return true;
end;
$$;

revoke all on function check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function check_rate_limit(text, int, int) to service_role;

-- Storage bucket for compressed WebP product photos (public read, tenant-scoped write)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  524288, -- 512 KB max per image (low-end Android friendly)
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do nothing;

-- Anyone can read product images (needed for public QR catalog)
create policy product_images_public_read on storage.objects
  for select using (bucket_id = 'product-images');

-- Shop members can only upload into their own <shop_id>/... folder when writable
create policy product_images_tenant_insert on storage.objects
  for insert with check (
    bucket_id = 'product-images'
    and auth.role() = 'authenticated'
    and is_shop_member(((storage.foldername(name))[1])::uuid)
    and shop_is_writable(((storage.foldername(name))[1])::uuid)
  );

create policy product_images_tenant_update on storage.objects
  for update using (
    bucket_id = 'product-images'
    and auth.role() = 'authenticated'
    and is_shop_member(((storage.foldername(name))[1])::uuid)
    and shop_is_writable(((storage.foldername(name))[1])::uuid)
  );

create policy product_images_tenant_delete on storage.objects
  for delete using (
    bucket_id = 'product-images'
    and auth.role() = 'authenticated'
    and is_shop_owner(((storage.foldername(name))[1])::uuid)
    and shop_is_writable(((storage.foldername(name))[1])::uuid)
  );

