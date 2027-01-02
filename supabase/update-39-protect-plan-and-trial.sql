-- ============================================================
-- Update 39: only the server may change a plan or a trial date
-- Run in: Supabase Dashboard > SQL Editor
--
-- Before this, a signed-in user could change their own subscriptions row and trial_ends_at
-- through the public API. Plans are written by the billing webhooks (service role) and the
-- sign-up triggers (security definer); neither is affected. Users can still read their own row.
-- Safe to run more than once. Changes no existing data.
-- ============================================================
BEGIN;

DROP POLICY IF EXISTS "sub_insert_own" ON public.subscriptions;
DROP POLICY IF EXISTS "sub_update_own" ON public.subscriptions;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.subscriptions FROM anon, authenticated;

-- profiles stays editable (name, time zone, invoice details), so only this column is protected.
-- The old value is kept quietly instead of raising an error, so saving other fields still works.
CREATE OR REPLACE FUNCTION public.protect_trial_end()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'UPDATE' THEN
      NEW.trial_ends_at := OLD.trial_ends_at;
    ELSE
      NEW.trial_ends_at := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_trial_end ON public.profiles;
CREATE TRIGGER trg_protect_trial_end
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_trial_end();

COMMIT;
