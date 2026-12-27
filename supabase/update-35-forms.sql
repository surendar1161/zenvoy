-- ============================================================
-- Update 35 — Standalone forms (PRD 38)
-- Run in: Supabase Dashboard → SQL Editor, after update-27 (custom fields)
-- and update-34 (form fields). Safe to run more than once.
--
-- forms          : a form the owner builds and shares at /f/<token>
-- form_responses : one row per submission, written only by the server route
--                  (service role); the owner can read and delete them.
--
-- No anonymous policies: the public page and the submit go through
-- /api/forms/public and /api/forms/submit, like the client portal.
-- Free plan: 1 form (not archived) and 25 responses per calendar month,
-- enforced here; lib/forms.ts only shows the messages.
-- ============================================================

CREATE TABLE IF NOT EXISTS forms (
  id                      UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                 UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title                   TEXT        NOT NULL DEFAULT 'Untitled form',
  description             TEXT,
  fields                  JSONB       NOT NULL DEFAULT '[]'::jsonb,
  thank_you_message       TEXT,
  token                   TEXT        NOT NULL UNIQUE
                                      DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  status                  TEXT        NOT NULL DEFAULT 'open',
  ask_contact             BOOLEAN     NOT NULL DEFAULT TRUE,
  create_client_on_submit BOOLEAN     NOT NULL DEFAULT TRUE,
  field_mapping           JSONB       NOT NULL DEFAULT '{}'::jsonb,
  portal_id               UUID        REFERENCES client_portals(id) ON DELETE SET NULL,
  project_id              UUID        REFERENCES projects(id) ON DELETE SET NULL,
  brand                   JSONB,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT forms_status_ok   CHECK (status IN ('open', 'closed', 'archived')),
  CONSTRAINT forms_fields_ok   CHECK (jsonb_typeof(fields) = 'array' AND jsonb_array_length(fields) <= 30),
  CONSTRAINT forms_mapping_ok  CHECK (jsonb_typeof(field_mapping) = 'object'),
  CONSTRAINT forms_title_ok    CHECK (char_length(title) BETWEEN 1 AND 120),
  CONSTRAINT forms_desc_ok     CHECK (description IS NULL OR char_length(description) <= 2000),
  CONSTRAINT forms_thanks_ok   CHECK (thank_you_message IS NULL OR char_length(thank_you_message) <= 1000),
  CONSTRAINT forms_token_ok    CHECK (token ~ '^[A-Za-z0-9]{32,64}$')
);

CREATE INDEX IF NOT EXISTS forms_user_idx    ON forms (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS forms_portal_idx  ON forms (portal_id) WHERE portal_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS forms_project_idx ON forms (project_id) WHERE project_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS form_responses (
  id               UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  form_id          UUID        NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  user_id          UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  answers          JSONB       NOT NULL DEFAULT '{}'::jsonb,
  fields_snapshot  JSONB       NOT NULL DEFAULT '[]'::jsonb,
  respondent_name  TEXT,
  respondent_email TEXT,
  client_id        UUID        REFERENCES clients(id) ON DELETE SET NULL,
  project_id       UUID        REFERENCES projects(id) ON DELETE SET NULL,
  portal_id        UUID        REFERENCES client_portals(id) ON DELETE SET NULL,
  source           TEXT        NOT NULL DEFAULT 'link',
  ip_hash          TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT form_responses_answers_ok CHECK (jsonb_typeof(answers) = 'object' AND pg_column_size(answers) < 65536),
  CONSTRAINT form_responses_snapshot_ok CHECK (jsonb_typeof(fields_snapshot) = 'array'),
  CONSTRAINT form_responses_source_ok CHECK (source IN ('link', 'portal'))
);

CREATE INDEX IF NOT EXISTS form_responses_form_idx ON form_responses (form_id, created_at DESC);
CREATE INDEX IF NOT EXISTS form_responses_user_idx ON form_responses (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS form_responses_ip_idx   ON form_responses (ip_hash, created_at DESC) WHERE ip_hash IS NOT NULL;

-- The response's owner must be the form's owner (the server sets both; this makes it impossible to get wrong).
CREATE OR REPLACE FUNCTION form_response_owner()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT f.user_id INTO NEW.user_id FROM forms f WHERE f.id = NEW.form_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_form_response_owner ON form_responses;
CREATE TRIGGER trg_form_response_owner
  BEFORE INSERT ON form_responses FOR EACH ROW EXECUTE FUNCTION form_response_owner();

-- ── Row level security: owner only ──────────────────────────
ALTER TABLE forms          ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS forms_select_own ON forms;
DROP POLICY IF EXISTS forms_insert_own ON forms;
DROP POLICY IF EXISTS forms_update_own ON forms;
DROP POLICY IF EXISTS forms_delete_own ON forms;
CREATE POLICY forms_select_own ON forms FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY forms_insert_own ON forms FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY forms_update_own ON forms FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY forms_delete_own ON forms FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS form_responses_select_own ON form_responses;
DROP POLICY IF EXISTS form_responses_delete_own ON form_responses;
CREATE POLICY form_responses_select_own ON form_responses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY form_responses_delete_own ON form_responses FOR DELETE USING (auth.uid() = user_id);
-- No INSERT/UPDATE policy: responses are written by /api/forms/submit with the service role.

-- ── Free plan limits ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION form_owner_has_pro(owner UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = owner AND s.plan IN ('pro', 'business'))
      OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = owner AND p.trial_ends_at > NOW());
$$;

CREATE OR REPLACE FUNCTION enforce_form_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  existing INTEGER;
BEGIN
  IF NEW.status = 'archived' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status <> 'archived' THEN RETURN NEW; END IF;
  IF form_owner_has_pro(NEW.user_id) THEN RETURN NEW; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('forms:' || NEW.user_id::text));
  SELECT COUNT(*) INTO existing FROM forms
   WHERE user_id = NEW.user_id AND status <> 'archived' AND id <> NEW.id;
  IF existing >= 1 THEN
    RAISE EXCEPTION 'form_limit: the Free plan allows 1 active form (upgrade to Pro for unlimited)'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_form_limit ON forms;
CREATE TRIGGER trg_form_limit
  BEFORE INSERT OR UPDATE OF status ON forms FOR EACH ROW EXECUTE FUNCTION enforce_form_limit();

CREATE OR REPLACE FUNCTION enforce_form_response_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  this_month INTEGER;
BEGIN
  IF form_owner_has_pro(NEW.user_id) THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('form_responses:' || NEW.user_id::text));
  SELECT COUNT(*) INTO this_month FROM form_responses
   WHERE user_id = NEW.user_id AND created_at >= date_trunc('month', NOW());
  IF this_month >= 25 THEN
    RAISE EXCEPTION 'form_response_limit: the Free plan allows 25 form responses per month'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

-- Named so it sorts after trg_form_response_owner (triggers fire in name order), so user_id is set first.
DROP TRIGGER IF EXISTS trg_form_response_zlimit ON form_responses;
CREATE TRIGGER trg_form_response_zlimit
  BEFORE INSERT ON form_responses FOR EACH ROW EXECUTE FUNCTION enforce_form_response_limit();

-- ── updated_at ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION forms_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := NOW(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS trg_forms_updated ON forms;
CREATE TRIGGER trg_forms_updated BEFORE UPDATE ON forms FOR EACH ROW EXECUTE FUNCTION forms_touch_updated_at();

COMMENT ON TABLE forms IS 'Standalone forms (PRD 38). Public by secret token via /api/forms/public; owner-only under RLS.';
COMMENT ON TABLE form_responses IS 'Form submissions, written by /api/forms/submit (service role). Owner can read and delete them.';
