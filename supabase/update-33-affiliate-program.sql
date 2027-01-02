-- ============================================================
-- Update 33 — Affiliate program (in-house): applications, commissions, payouts
-- Run in: Supabase Dashboard → SQL Editor, AFTER update-31-referrals.sql.
-- NOT applied automatically. Review, then run by hand. Safe to run twice.
--
-- Rules live in lib/affiliates.ts: 25% of each payment (tax excluded) for 12 months
-- from the referred customer's first payment, 30-day hold, refunds reverse commission.
-- Only approved affiliates earn. All writes happen server-side with the service role;
-- users can only read their own rows.
-- ============================================================

-- One application per user. Approval is manual (owner page /admin/affiliates).
CREATE TABLE IF NOT EXISTS affiliates (
  user_id        UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  status         TEXT        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  full_name      TEXT        NOT NULL,
  channel_type   TEXT        NOT NULL,
  channel_url    TEXT        NOT NULL,
  audience_size  TEXT,
  country        TEXT        NOT NULL,
  payout_method  TEXT        NOT NULL CHECK (payout_method IN ('paypal','wise')),
  payout_email   TEXT        NOT NULL,
  pitch          TEXT,
  applied_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at     TIMESTAMPTZ,
  decision_note  TEXT
);
ALTER TABLE affiliates ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "affiliates_read_own" ON affiliates FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Money paid to an affiliate (recorded by the owner after paying by PayPal or Wise).
CREATE TABLE IF NOT EXISTS affiliate_payouts (
  id                 UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  affiliate_user_id  UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  currency           TEXT        NOT NULL,
  amount_minor       BIGINT      NOT NULL CHECK (amount_minor > 0),
  method             TEXT        NOT NULL,
  reference          TEXT,
  paid_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE affiliate_payouts ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "affiliate_payouts_read_own" ON affiliate_payouts FOR SELECT USING (auth.uid() = affiliate_user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- One row per Chargebee payment (positive) or refund (negative) of a referred customer.
-- source_id is the Chargebee transaction id, so a retried webhook cannot double-count.
CREATE TABLE IF NOT EXISTS affiliate_commissions (
  id                 UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  affiliate_user_id  UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id   UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_id          TEXT        NOT NULL UNIQUE,
  kind               TEXT        NOT NULL CHECK (kind IN ('payment','refund')),
  currency           TEXT        NOT NULL,
  base_minor         BIGINT      NOT NULL,
  commission_minor   BIGINT      NOT NULL,
  occurred_at        TIMESTAMPTZ NOT NULL,
  payable_at         TIMESTAMPTZ NOT NULL,
  payout_id          UUID        REFERENCES affiliate_payouts(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE affiliate_commissions ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "affiliate_commissions_read_own" ON affiliate_commissions FOR SELECT USING (auth.uid() = affiliate_user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS idx_aff_comm_affiliate ON affiliate_commissions (affiliate_user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_aff_comm_referred  ON affiliate_commissions (referred_user_id, kind, occurred_at);
