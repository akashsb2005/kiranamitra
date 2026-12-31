-- ==============================================================================
-- Kirana SaaS PWA — Migration 0021: Isolated Per-Customer Order Sequence Numbers
-- Ensures EVERY customer only sees THEIR OWN personal order count:
--   Customer A: Order #1, Order #2, Order #3...
--   Customer B: Order #1, Order #2...
-- Never leaks the shop's cumulative order total to other customers!
-- Owner side keeps shop-wide ORD-0001, ORD-0002... untouched for accounting/GST.
-- ==============================================================================

alter table public.orders
  add column if not exists customer_order_seq integer;

-- Backfill existing orders per (shop_id, customer_id or customer_phone)
with ranked as (
  select
    id,
    row_number() over (
      partition by shop_id, coalesce(customer_id::text, customer_phone)
      order by created_at asc, id asc
    )::int as seq
  from public.orders
)
update public.orders o
set customer_order_seq = r.seq
from ranked r
where o.id = r.id
  and o.customer_order_seq is null;

-- Trigger: auto-assign isolated per-customer order number on every new order
create or replace function trg_orders_assign_customer_seq()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next integer;
begin
  if new.customer_order_seq is null then
    -- Serialize per shop + customer key to keep numbers contiguous and collision-free
    perform pg_advisory_xact_lock(
      hashtext(new.shop_id::text || ':' || coalesce(new.customer_id::text, new.customer_phone))
    );

    select coalesce(max(customer_order_seq), 0) + 1
      into v_next
    from public.orders
    where shop_id = new.shop_id
      and (
        (new.customer_id is not null and customer_id = new.customer_id)
        or (new.customer_id is null and customer_phone = new.customer_phone)
        or (customer_phone = new.customer_phone)
      );

    new.customer_order_seq := v_next;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_set_customer_seq on public.orders;
create trigger trg_orders_set_customer_seq
  before insert on public.orders
  for each row execute function trg_orders_assign_customer_seq();

create index if not exists idx_orders_shop_cust_seq
  on public.orders (shop_id, customer_id, customer_order_seq desc);
