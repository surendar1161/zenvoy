-- ============================================================
-- Update 34 — Input form fields on proposals and contracts (PRD 11)
-- Run in: Supabase Dashboard → SQL Editor, after update-24.
-- Safe to run more than once.
--
-- form_fields  : the freelancer's field definitions (array, display order)
-- form_answers : the client's answers, written by /api/sign-document and
--                /api/accept-document together with the signature
--
-- Once a document is signed or accepted, both columns are frozen: nobody,
-- including the owner, can change the fields or the answers afterwards.
-- No new RLS policies: the existing owner policies cover these columns.
-- ============================================================

ALTER TABLE proposals
  ADD COLUMN IF NOT EXISTS form_fields  JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS form_answers JSONB;

ALTER TABLE contracts
  ADD COLUMN IF NOT EXISTS form_fields  JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS form_answers JSONB;

-- Shape checks: definitions are an array of at most 20, answers an object.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'proposals_form_fields_shape') THEN
    ALTER TABLE proposals ADD CONSTRAINT proposals_form_fields_shape
      CHECK (jsonb_typeof(form_fields) = 'array' AND jsonb_array_length(form_fields) <= 20);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'proposals_form_answers_shape') THEN
    ALTER TABLE proposals ADD CONSTRAINT proposals_form_answers_shape
      CHECK (form_answers IS NULL OR jsonb_typeof(form_answers) = 'object');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contracts_form_fields_shape') THEN
    ALTER TABLE contracts ADD CONSTRAINT contracts_form_fields_shape
      CHECK (jsonb_typeof(form_fields) = 'array' AND jsonb_array_length(form_fields) <= 20);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contracts_form_answers_shape') THEN
    ALTER TABLE contracts ADD CONSTRAINT contracts_form_answers_shape
      CHECK (form_answers IS NULL OR jsonb_typeof(form_answers) = 'object');
  END IF;
END $$;

-- Freeze fields and answers once the document is signed or accepted.
-- Reads signed_at / accepted_at through to_jsonb so it works whether or not a
-- table has both columns.
CREATE OR REPLACE FUNCTION freeze_signed_form_fields()
RETURNS TRIGGER AS $$
DECLARE
  old_row JSONB := to_jsonb(OLD);
  was_completed BOOLEAN;
BEGIN
  was_completed := (old_row->>'signed_at') IS NOT NULL OR (old_row->>'accepted_at') IS NOT NULL;
  IF was_completed THEN
    IF NEW.form_fields IS DISTINCT FROM OLD.form_fields THEN
      RAISE EXCEPTION 'form_fields_locked: the form on a signed or accepted document cannot be changed';
    END IF;
    IF NEW.form_answers IS DISTINCT FROM OLD.form_answers THEN
      RAISE EXCEPTION 'form_answers_locked: answers on a signed or accepted document cannot be changed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_freeze_form_fields ON proposals;
CREATE TRIGGER trg_freeze_form_fields
  BEFORE UPDATE ON proposals
  FOR EACH ROW EXECUTE FUNCTION freeze_signed_form_fields();

DROP TRIGGER IF EXISTS trg_freeze_form_fields ON contracts;
CREATE TRIGGER trg_freeze_form_fields
  BEFORE UPDATE ON contracts
  FOR EACH ROW EXECUTE FUNCTION freeze_signed_form_fields();

COMMENT ON COLUMN proposals.form_fields  IS 'Client form field definitions (PRD 11). Frozen once signed or accepted.';
COMMENT ON COLUMN proposals.form_answers IS 'Client answers written with the signature. Frozen once signed or accepted.';
COMMENT ON COLUMN contracts.form_fields  IS 'Client form field definitions (PRD 11). Frozen once signed or accepted.';
COMMENT ON COLUMN contracts.form_answers IS 'Client answers written with the signature. Frozen once signed or accepted.';
