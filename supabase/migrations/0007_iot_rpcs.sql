-- ==============================================================================
-- Kirana SaaS PWA — Migration 0007: IoT Bin Weight Monitoring RPCs (Phase 5)
-- INVENTORY ALERTS ONLY — NOT for legal metrology / customer billing.
-- ==============================================================================

create or replace function ingest_iot_weight(
  p_device_code text,
  p_gross_weight_kg numeric,
  p_rssi int default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device public.iot_devices%rowtype;
  v_net_weight numeric(10,3);
  v_is_low boolean;
begin
  select * into v_device
  from public.iot_devices
  where device_code = trim(p_device_code) and is_active = true
  for update;

  if not found then
    raise exception 'DEVICE_NOT_FOUND';
  end if;

  v_net_weight := greatest(0, round((p_gross_weight_kg - v_device.tare_weight_kg)::numeric, 3));
  v_is_low := v_net_weight <= v_device.low_weight_threshold_kg;

  insert into public.iot_readings (
    shop_id, device_id, gross_weight_kg, net_weight_kg, rssi
  ) values (
    v_device.shop_id, v_device.id, round(p_gross_weight_kg::numeric, 3), v_net_weight, p_rssi
  );

  update public.iot_devices
  set last_weight_kg = v_net_weight,
      last_seen_at = now(),
      is_low_stock = v_is_low
  where id = v_device.id;

  if v_is_low then
    if not exists (
      select 1 from public.alerts
      where shop_id = v_device.shop_id
        and alert_type = 'iot_low_weight'
        and ref_id = v_device.id
        and resolved_at is null
    ) then
      insert into public.alerts (shop_id, alert_type, severity, title_key, payload, ref_type, ref_id)
      values (
        v_device.shop_id, 'iot_low_weight', 'warning', 'alerts.iotLowWeight',
        jsonb_build_object(
          'label', v_device.label,
          'weight_kg', v_net_weight,
          'threshold_kg', v_device.low_weight_threshold_kg
        ),
        'iot_device', v_device.id
      );
    end if;
  else
    update public.alerts
    set resolved_at = now(), is_read = true
    where shop_id = v_device.shop_id
      and alert_type = 'iot_low_weight'
      and ref_id = v_device.id
      and resolved_at is null;
  end if;

  return jsonb_build_object(
    'device_id', v_device.id,
    'shop_id', v_device.shop_id,
    'net_weight_kg', v_net_weight,
    'is_low_stock', v_is_low
  );
end;
$$;

revoke all on function ingest_iot_weight(text, numeric, int) from public, anon, authenticated;
grant execute on function ingest_iot_weight(text, numeric, int) to service_role;

-- Retention helper called by Vercel cron to keep IoT storage lean
create or replace function cleanup_old_iot_readings(p_keep_days int default 60)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int;
begin
  delete from public.iot_readings
  where recorded_at < now() - make_interval(days => greatest(7, p_keep_days));
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function cleanup_old_iot_readings(int) from public, anon, authenticated;
grant execute on function cleanup_old_iot_readings(int) to service_role;

