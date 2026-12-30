/**
 * What a client may see of a proposal or contract they hold the link to.
 *
 * Clients never read these tables themselves: a public read rule would let anyone list
 * every document. The server looks up one document by its unguessable id instead, checks
 * expiry and password, and returns only the fields listed here.
 */
export type PublicDocumentType = "proposal" | "contract";

type Row = Record<string, unknown>;

export type PublicDocumentResult =
  | { state: "ok"; document: Row }
  | { state: "expired" }
  | { state: "password_required"; wrong: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Never add user_id, view_password, signature_ip, signature_ua or party addresses here. */
const FIELDS: Record<PublicDocumentType, readonly string[]> = {
  proposal: [
    "id", "created_at", "proposal_text", "freelancer_name", "freelancer_title", "freelancer_email",
    "client_name", "client_company", "project_type", "currency", "total_budget", "deposit_amount",
    "payment_link", "tiers", "add_ons", "milestones", "brand_snapshot", "expires_at", "signed_at",
    "accepted_at", "signer_name", "signer_email", "show_scheduling", "form_fields", "form_answers",
  ],
  contract: [
    "id", "created_at", "contract_type_name", "governing_law", "party_a_name", "party_a_role",
    "party_b_name", "party_b_role", "contract_text", "status", "signed_at", "signer_name",
    "form_fields", "form_answers",
  ],
};

export const PUBLIC_TABLES: Record<PublicDocumentType, string> = { proposal: "proposals", contract: "contracts" };

export function isDocumentId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function isPublicDocumentType(value: unknown): value is PublicDocumentType {
  return value === "proposal" || value === "contract";
}

/** Applies expiry and password, then keeps only the public fields. */
export function toPublicDocument(
  type: PublicDocumentType, row: Row, password: unknown, now = new Date(),
): PublicDocumentResult {
  if (typeof row.expires_at === "string" && new Date(row.expires_at) < now) return { state: "expired" };
  if (row.view_password && row.view_password !== password) {
    return { state: "password_required", wrong: typeof password === "string" && password !== "" };
  }
  return { state: "ok", document: Object.fromEntries(FIELDS[type].filter(f => f in row).map(f => [f, row[f]])) };
}
