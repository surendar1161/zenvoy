-- ============================================================
-- Update 36 — Advance paid and bank details on invoices
-- Run in: Supabase Dashboard → SQL Editor. Safe to run more than once.
-- Apply BEFORE deploying the code that uses it.
--
-- profiles.invoice_details : the owner's saved phone, address, bank and UPI details
-- invoices.payment_details : copy of those details taken when the invoice is made,
--                            so later edits never change an invoice already sent
-- invoices.amount_paid     : advance received so far; balance due = total - amount_paid
--
-- No new RLS policies: both tables are already readable only by their owner.
-- Never return these JSONB columns from a public or client-facing API.
-- ============================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS invoice_details JSONB;

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS payment_details JSONB,
  ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(15,2) NOT NULL DEFAULT 0;

ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_amount_paid_check;
ALTER TABLE invoices ADD CONSTRAINT invoices_amount_paid_check CHECK (amount_paid >= 0);
