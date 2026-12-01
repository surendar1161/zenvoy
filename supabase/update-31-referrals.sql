-- ============================================================
-- Update 31 — Referral program (tracking only; payouts are manual)
-- Run in: Supabase Dashboard → SQL Editor
-- NOT applied automatically. Review, then run by hand.
-- ============================================================

-- Each user gets one short referral code, created the first time they open /referrals.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE;

CREATE TABLE IF NOT EXISTS referrals (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_id   UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_id   UUID        NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,  -- one referrer per person, first touch wins
  code          TEXT        NOT NULL,
  status        TEXT        NOT NULL DEFAULT 'signed_up' CHECK (status IN ('signed_up','converted')),
  converted_at  TIMESTAMPTZ,
  payout_status TEXT        NOT NULL DEFAULT 'none' CHECK (payout_status IN ('none','pending','paid','rejected')),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  CHECK (referrer_id <> referred_id)
);

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

-- A referrer can read only their own referrals. All writes happen server-side with the service role.
CREATE POLICY "referrals_read_own" ON referrals FOR SELECT USING (auth.uid() = referrer_id);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals (referrer_id, created_at DESC);
