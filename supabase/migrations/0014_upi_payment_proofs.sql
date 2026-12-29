-- ==============================================================================
-- Kirana SaaS PWA — Migration 0014: Private UPI Payment Screenshot Proofs
-- Customers upload a screenshot of their UPI payment for an order.
-- Stored in a PRIVATE bucket ('payment-proofs', public = false).
-- Only the respective shop's authenticated owner/staff can fetch a short-lived
-- signed URL via /api/orders/[orderId]/proof. NEVER publicly accessible!
-- ==============================================================================

alter table public.orders
  add column if not exists payment_proof_path text,
  add column if not exists payment_proof_uploaded_at timestamptz,
  add column if not exists payment_proof_note text;

-- Private storage bucket (public = false)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-proofs',
  'payment-proofs',
  false,
  2097152, -- 2 MB max per screenshot
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;
