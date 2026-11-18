-- ============================================================
-- Update 28 — Skills profile and Job Fit (Opportunities)
-- Run in: Supabase Dashboard → SQL Editor
-- Additive and reversible: the rollback is at the bottom.
-- Both tables are private to their owner. Client-facing code must
-- never read them.
-- ============================================================

-- ── 1. Skills profile (one row per user) ─────────────────────
CREATE TABLE IF NOT EXISTS skill_profiles (
  id                  UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id             UUID        NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,

  headline            TEXT        NOT NULL DEFAULT '' CHECK (char_length(headline) <= 160),
  skills              TEXT[]      NOT NULL DEFAULT '{}' CHECK (cardinality(skills) <= 40),
  services            TEXT[]      NOT NULL DEFAULT '{}' CHECK (cardinality(services) <= 20),

  rate_min            NUMERIC(10,2) CHECK (rate_min IS NULL OR rate_min >= 0),
  rate_max            NUMERIC(10,2) CHECK (rate_max IS NULL OR rate_max >= 0),
  currency            TEXT        NOT NULL DEFAULT 'USD' CHECK (char_length(currency) BETWEEN 3 AND 3),
  min_budget          NUMERIC(12,2) CHECK (min_budget IS NULL OR min_budget >= 0),

  preferred_platforms TEXT[]      NOT NULL DEFAULT '{}' CHECK (cardinality(preferred_platforms) <= 12),
  avoid_keywords      TEXT[]      NOT NULL DEFAULT '{}' CHECK (cardinality(avoid_keywords) <= 30),

  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT skill_profiles_rate_order
    CHECK (rate_min IS NULL OR rate_max IS NULL OR rate_min <= rate_max)
);

ALTER TABLE skill_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "skill_profiles_own" ON skill_profiles;
CREATE POLICY "skill_profiles_own" ON skill_profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE TRIGGER trg_skill_profiles_updated
  BEFORE UPDATE ON skill_profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── 2. Scored job postings ───────────────────────────────────
CREATE TABLE IF NOT EXISTS job_opportunities (
  id             UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id        UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  platform       TEXT        NOT NULL DEFAULT 'other'
                 CHECK (platform IN ('upwork','linkedin','fiverr','freelancer','toptal','contra','email','direct','other')),
  -- A reference only. The server never fetches this URL.
  source_url     TEXT        CHECK (source_url IS NULL OR char_length(source_url) <= 500),
  title          TEXT        NOT NULL DEFAULT '' CHECK (char_length(title) <= 200),
  raw_post       TEXT        NOT NULL CHECK (char_length(raw_post) BETWEEN 1 AND 20000),

  -- What the AI extracted: required skills, budget, timeline, client name.
  parsed         JSONB       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(parsed) = 'object'),

  -- Computed in application code, never by the AI.
  fit_score      INTEGER     NOT NULL CHECK (fit_score BETWEEN 0 AND 100),
  verdict        TEXT        NOT NULL CHECK (verdict IN ('bid','maybe','skip')),
  matched_skills TEXT[]      NOT NULL DEFAULT '{}',
  gaps           TEXT[]      NOT NULL DEFAULT '{}',
  red_flags      TEXT[]      NOT NULL DEFAULT '{}',
  suggested_rate TEXT,
  team_match     JSONB       CHECK (team_match IS NULL OR jsonb_typeof(team_match) IN ('object','array')),

  status         TEXT        NOT NULL DEFAULT 'new'
                 CHECK (status IN ('new','bid','skipped','won','lost')),
  proposal_id    UUID        REFERENCES proposals(id) ON DELETE SET NULL,

  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_job_opportunities_user_created
  ON job_opportunities (user_id, created_at DESC);

ALTER TABLE job_opportunities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "job_opportunities_own" ON job_opportunities;
CREATE POLICY "job_opportunities_own" ON job_opportunities
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE TRIGGER trg_job_opportunities_updated
  BEFORE UPDATE ON job_opportunities FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── Rollback (run only to undo this update) ──────────────────
-- DROP TABLE IF EXISTS job_opportunities;
-- DROP TABLE IF EXISTS skill_profiles;
