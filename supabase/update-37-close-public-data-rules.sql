-- update-37: stop anyone from listing portals, proposals and contracts.
--
-- DEPLOY THE APP CODE FIRST. The proposal and contract pages must already load through
-- /api/public-document, or client links stop working when these rules go.
--
-- The rules below let every visitor (and every signed-in account) read other people's rows,
-- and mark open proposals accepted or contracts signed. Clients are served by the server
-- instead (lib/public-document.ts, lib/portal-server.ts). Owners keep their own "_own" rules.
-- Safe to run more than once.

BEGIN;

DROP POLICY IF EXISTS "proposals_sign_public_select" ON public.proposals;
DROP POLICY IF EXISTS "proposals_sign_public_update" ON public.proposals;
DROP POLICY IF EXISTS "contracts_sign_public_select" ON public.contracts;
DROP POLICY IF EXISTS "contracts_sign_public_update" ON public.contracts;

DROP POLICY IF EXISTS "portals_public"       ON public.client_portals;
DROP POLICY IF EXISTS "pfiles_public"        ON public.portal_files;
DROP POLICY IF EXISTS "pfiles_client_insert" ON public.portal_files;
DROP POLICY IF EXISTS "pinv_public"          ON public.portal_invoices;

-- Owners read and wrote portal messages only through the public rules, so give them their own.
DROP POLICY IF EXISTS "pmsg_select_any"   ON public.portal_messages;
DROP POLICY IF EXISTS "pmsg_insert_any"   ON public.portal_messages;
DROP POLICY IF EXISTS "pmsg_update_owner" ON public.portal_messages;
DROP POLICY IF EXISTS "pmsg_own"          ON public.portal_messages;
CREATE POLICY "pmsg_own" ON public.portal_messages
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.client_portals p
                 WHERE p.id = portal_messages.portal_id AND p.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.client_portals p
                      WHERE p.id = portal_messages.portal_id AND p.user_id = auth.uid()));

COMMIT;
