-- ==============================================================================
-- Kirana SaaS PWA — Migration 0017: Universal Retail & Wholesale Shop Types
-- 1. Adds 14 wholesale & retail product units to product_unit enum
-- 2. Adds business_type & business_type_label to public.shops (defaults to 'grocery')
-- 3. Adds optional brand & hsn_code columns to public.products
-- 100% additive & backward-compatible — zero existing shop data modified.
-- ==============================================================================

-- 1. Expand product_unit enum with universal retail & wholesale units
alter type product_unit add value if not exists 'box';
alter type product_unit add value if not exists 'carton';
alter type product_unit add value if not exists 'bag';
alter type product_unit add value if not exists 'sack';
alter type product_unit add value if not exists 'quintal';
alter type product_unit add value if not exists 'tin';
alter type product_unit add value if not exists 'jar';
alter type product_unit add value if not exists 'bottle';
alter type product_unit add value if not exists 'bundle';
alter type product_unit add value if not exists 'ream';
alter type product_unit add value if not exists 'set';
alter type product_unit add value if not exists 'pair';
alter type product_unit add value if not exists 'meter';
alter type product_unit add value if not exists 'ft';

-- 2. Shop business type (existing shops default safely to 'grocery')
alter table public.shops
  add column if not exists business_type text not null default 'grocery',
  add column if not exists business_type_label text;

create index if not exists idx_shops_business_type
  on public.shops (business_type);

-- 3. Optional universal product metadata (Brand & GST HSN code)
alter table public.products
  add column if not exists brand text,
  add column if not exists hsn_code text;
