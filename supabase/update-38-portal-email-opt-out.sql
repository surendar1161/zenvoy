-- Update 38: let a client turn off emails about their portal.
-- The unsubscribe link in portal emails sets this to false (app/api/unsubscribe, ?portal=<token>).
-- Apply BEFORE deploying the code that uses it. Safe to run twice. No policy changes.
ALTER TABLE public.client_portals
  ADD COLUMN IF NOT EXISTS client_emails_enabled BOOLEAN NOT NULL DEFAULT TRUE;
