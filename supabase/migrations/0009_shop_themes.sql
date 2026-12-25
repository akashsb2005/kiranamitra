-- ==============================================================================
-- Kirana SaaS PWA — Migration 0009: Shop Website Background / Theme Presets
-- Lets each shop owner customize their workspace & public QR storefront background.
-- Safe additive migration.
-- ==============================================================================

alter table shops
  add column if not exists theme_preset text not null default 'fresh_teal',
  add column if not exists theme_bg_url text;
