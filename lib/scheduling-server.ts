import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidPortalToken } from "@/lib/portal-server";
import { normalizeHttpsLink } from "@/lib/scheduling";

/**
 * Where a client sees "Book a Meeting": a signed or accepted proposal, or an active portal.
 * Read with the service-role client, because clients can't read the freelancer's profile.
 * userId and clientEmail are for the server only: never send them to the browser.
 */
export type SchedulingSource = {
  kind: "proposal" | "portal";
  id: string;
  userId: string;
  clientName: string;
  clientEmail: string | null;
  link: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function findSchedulingSource(
  db: SupabaseClient, ref: { proposalId?: unknown; portalToken?: unknown },
): Promise<SchedulingSource | null> {
  let found: Omit<SchedulingSource, "link"> | null = null;

  if (typeof ref.proposalId === "string" && UUID.test(ref.proposalId)) {
    const { data: p } = await db.from("proposals")
      .select("id, user_id, client_name, signer_name, signer_email, signed_at, accepted_at, show_scheduling")
      .eq("id", ref.proposalId).maybeSingle();
    if (p?.user_id && (p.signed_at || p.accepted_at) && p.show_scheduling !== false) {
      found = { kind: "proposal", id: p.id, userId: p.user_id, clientName: p.signer_name || p.client_name || "Client", clientEmail: p.signer_email || null };
    }
  } else if (isValidPortalToken(ref.portalToken)) {
    const { data: p } = await db.from("client_portals")
      .select("id, user_id, client_name, client_email").eq("token", ref.portalToken).eq("is_active", true).maybeSingle();
    if (p) found = { kind: "portal", id: p.id, userId: p.user_id, clientName: p.client_name || "Client", clientEmail: p.client_email || null };
  }
  if (!found) return null;

  const { data: profile } = await db.from("profiles")
    .select("scheduling_enabled, scheduling_link").eq("id", found.userId).maybeSingle();
  const link = profile?.scheduling_enabled ? normalizeHttpsLink(profile.scheduling_link) : null;
  return link ? { ...found, link } : null;
}
