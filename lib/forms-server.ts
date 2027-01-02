/**
 * Server-only logic for public forms (PRD 38): load a form by its secret token and
 * record a submission. Uses the service-role client (forms and form_responses have
 * no anonymous policies), so callers must fail closed when it is missing.
 *
 * Nothing returned to the public includes user_id, the owner's email, other
 * responses or internal settings such as the field mapping.
 */
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { escapeLike } from "./portal-server";
import { checkSubmittedAnswers, parseFormFields, type FormFieldDefinition } from "./form-fields";
import type { CustomFieldDefinition } from "./custom-fields";
import {
  MAX_STANDALONE_FIELDS, checkContact, clientPatchFromAnswers, isHoneypotTripped, isValidFormToken,
  limitErrorKind, mergeClientPatch, projectFieldPatch, rateLimitDecision, responseRows, sanitizeMapping,
  type ClientColumn, type FieldMapping,
} from "./forms";
import { sendNotificationEmail } from "./email";
import { executeAutomations } from "./automations/engine";

export interface PublicForm {
  title: string;
  description: string | null;
  fields: FormFieldDefinition[];
  status: "open" | "closed";
  askContact: boolean;
  thankYouMessage: string | null;
  brand: { primaryColor?: string; companyName?: string; logoUrl?: string } | null;
  showBranding: boolean;
}

const FORM_COLUMNS =
  "id, user_id, title, description, fields, thank_you_message, status, ask_contact, create_client_on_submit, field_mapping, portal_id, project_id, brand";

interface FormRow {
  id: string; user_id: string; title: string; description: string | null; fields: unknown;
  thank_you_message: string | null; status: string; ask_contact: boolean; create_client_on_submit: boolean;
  field_mapping: unknown; portal_id: string | null; project_id: string | null; brand: unknown;
}

export function hashIp(ip: string): string {
  const salt = process.env.FORMS_IP_SALT ?? "signtoship-forms-v1";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

function cleanBrand(raw: unknown): PublicForm["brand"] {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  const out: NonNullable<PublicForm["brand"]> = {};
  if (typeof b.primaryColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(b.primaryColor)) out.primaryColor = b.primaryColor;
  if (typeof b.companyName === "string") out.companyName = b.companyName.slice(0, 120);
  if (typeof b.logoUrl === "string" && /^https:\/\//.test(b.logoUrl)) out.logoUrl = b.logoUrl.slice(0, 500);
  return Object.keys(out).length ? out : null;
}

async function ownerHasPro(db: SupabaseClient, ownerId: string): Promise<boolean> {
  const { data, error } = await db.rpc("form_owner_has_pro", { owner: ownerId });
  if (error) return false;
  return data === true;
}

async function loadFormRow(db: SupabaseClient, token: string): Promise<FormRow | null> {
  const { data } = await db.from("forms").select(FORM_COLUMNS).eq("token", token).maybeSingle();
  return (data as FormRow | null) ?? null;
}

/** The public view of a form, or null when the token is unknown or the form is archived. */
export async function loadPublicForm(db: SupabaseClient, token: string): Promise<PublicForm | null> {
  if (!isValidFormToken(token)) return null;
  const form = await loadFormRow(db, token);
  if (!form || form.status === "archived") return null;
  return {
    title: form.title,
    description: form.description,
    fields: parseFormFields(form.fields, MAX_STANDALONE_FIELDS),
    status: form.status === "closed" ? "closed" : "open",
    askContact: form.ask_contact,
    thankYouMessage: form.thank_you_message,
    brand: cleanBrand(form.brand),
    showBranding: !(await ownerHasPro(db, form.user_id)),
  };
}

export interface SubmitInput {
  token: unknown;
  answers: unknown;
  name?: unknown;
  email?: unknown;
  /** Honeypot: a hidden input real visitors leave empty. */
  website?: unknown;
  ip: string;
}

export type SubmitResult =
  | { status: 200; body: { ok: true; thankYouMessage: string | null } }
  | { status: 400; body: { error: string; fieldErrors?: Record<string, string> } }
  | { status: 403 | 404 | 409 | 429 | 500; body: { error: string } };

type ClientRow = Partial<Record<ClientColumn, string | null>> & { id: string };
const CLIENT_COLUMNS = "id, name, company, email, phone, website, address, city";

async function findClientByEmail(db: SupabaseClient, ownerId: string, email: string): Promise<ClientRow | null> {
  const { data } = await db.from("clients").select(CLIENT_COLUMNS)
    .eq("user_id", ownerId).ilike("email", escapeLike(email)).limit(1).maybeSingle();
  return (data as ClientRow | null) ?? null;
}

/**
 * Find or create the client for a submission and write mapped answers onto it.
 * Returns the client id, or null when no client applies.
 */
async function resolveClient(
  db: SupabaseClient, form: FormRow, mapping: FieldMapping, answers: Record<string, unknown>,
  contact: { name: string | null; email: string | null },
): Promise<string | null> {
  const patch = clientPatchFromAnswers(mapping, answers);
  const email = contact.email ?? patch.email ?? null;
  const trusted = !!form.project_id || !!form.portal_id;
  let client: ClientRow | null = null;

  if (form.project_id) {
    const { data: project } = await db.from("projects").select("id, client_id")
      .eq("id", form.project_id).eq("user_id", form.user_id).maybeSingle();
    const clientId = (project as { client_id: string | null } | null)?.client_id;
    if (clientId) {
      const { data } = await db.from("clients").select(CLIENT_COLUMNS).eq("id", clientId).eq("user_id", form.user_id).maybeSingle();
      client = (data as ClientRow | null) ?? null;
    }
  } else if (form.portal_id) {
    const { data: portal } = await db.from("client_portals").select("client_email")
      .eq("id", form.portal_id).eq("user_id", form.user_id).maybeSingle();
    const portalEmail = (portal as { client_email: string | null } | null)?.client_email;
    if (portalEmail) client = await findClientByEmail(db, form.user_id, portalEmail);
  } else if (email) {
    client = await findClientByEmail(db, form.user_id, email);
  }

  if (client) {
    const update = mergeClientPatch(client, patch, trusted);
    if (Object.keys(update).length) {
      await db.from("clients").update(update).eq("id", client.id).eq("user_id", form.user_id);
    }
    return client.id;
  }

  // New lead from a public link (or a portal whose client is not in the CRM yet).
  if (!form.create_client_on_submit || !email) return null;
  const { email: _ignored, ...rest } = patch;
  void _ignored;
  const name = patch.name ?? contact.name ?? email;
  const { data: created, error } = await db.from("clients").insert({
    ...rest, name, email, user_id: form.user_id, status: "lead", source: "form",
  }).select("id").single();
  if (error) { console.error("[forms] could not create client:", error.message); return null; }
  return (created as { id: string }).id;
}

async function loadProjectDefs(db: SupabaseClient, form: FormRow): Promise<CustomFieldDefinition[]> {
  if (!form.project_id) return [];
  const { data } = await db.from("custom_field_definitions").select("*")
    .eq("user_id", form.user_id).eq("entity", "project");
  return (data ?? []) as CustomFieldDefinition[];
}

async function applyProjectFields(
  db: SupabaseClient, form: FormRow, mapping: FieldMapping, answers: Record<string, unknown>,
  defs: CustomFieldDefinition[],
): Promise<void> {
  if (!form.project_id || !defs.length) return;
  const patch = projectFieldPatch(mapping, answers, defs);
  if (!Object.keys(patch).length) return;
  const { data: project } = await db.from("projects").select("custom_fields")
    .eq("id", form.project_id).eq("user_id", form.user_id).maybeSingle();
  const current = ((project as { custom_fields?: Record<string, unknown> } | null)?.custom_fields) ?? {};
  await db.from("projects").update({ custom_fields: { ...current, ...patch } })
    .eq("id", form.project_id).eq("user_id", form.user_id);
}

/** Validate and record a public submission, then notify the owner and run automations. */
export async function submitFormResponse(db: SupabaseClient, input: SubmitInput): Promise<SubmitResult> {
  if (!isValidFormToken(input.token)) return { status: 404, body: { error: "Form not found." } };

  // Bots that fill the hidden field get a normal-looking success and nothing is stored.
  if (isHoneypotTripped(input.website)) return { status: 200, body: { ok: true, thankYouMessage: null } };

  const form = await loadFormRow(db, input.token);
  if (!form || form.status === "archived") return { status: 404, body: { error: "Form not found." } };
  if (form.status === "closed") return { status: 409, body: { error: "This form is closed and no longer accepts responses." } };

  const fields = parseFormFields(form.fields, MAX_STANDALONE_FIELDS);
  const contact = checkContact(form.ask_contact, input.name, input.email);
  const check = checkSubmittedAnswers(fields, input.answers, MAX_STANDALONE_FIELDS);
  const fieldErrors = { ...(contact.ok ? {} : contact.errors), ...(check.ok ? {} : check.errors) };
  if (!contact.ok || !check.ok) {
    const first = Object.values(fieldErrors)[0] ?? "Please check the form.";
    return { status: 400, body: { error: first, fieldErrors } };
  }
  const answers = check.answers ?? {};

  const ipHash = hashIp(input.ip || "unknown");
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const [{ count: ipCount }, { count: formCount }] = await Promise.all([
    db.from("form_responses").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", hourAgo),
    db.from("form_responses").select("id", { count: "exact", head: true }).eq("form_id", form.id).gte("created_at", hourAgo),
  ]);
  const rate = rateLimitDecision(ipCount ?? 0, formCount ?? 0);
  if (!rate.ok) return { status: 429, body: { error: rate.error } };

  const { data: inserted, error: insertErr } = await db.from("form_responses").insert({
    form_id: form.id,
    user_id: form.user_id,
    answers,
    fields_snapshot: fields,
    respondent_name: contact.name,
    respondent_email: contact.email,
    project_id: form.project_id,
    portal_id: form.portal_id,
    source: form.portal_id ? "portal" : "link",
    ip_hash: ipHash,
  }).select("id").single();

  if (insertErr || !inserted) {
    if (limitErrorKind(insertErr?.message) === "form_response_limit") {
      return { status: 403, body: { error: "This form isn't accepting responses right now. Please contact the sender." } };
    }
    console.error("[forms] insert failed:", insertErr?.message);
    return { status: 500, body: { error: "Could not save your response. Please try again." } };
  }
  const responseId = (inserted as { id: string }).id;

  // Linking to the client and project is best effort: the response is already saved.
  let clientId: string | null = null;
  try {
    // Project custom field targets are only valid against this owner's definitions.
    const defs = await loadProjectDefs(db, form);
    const mapping = sanitizeMapping(form.field_mapping, fields, defs);
    clientId = await resolveClient(db, form, mapping, answers, contact);
    if (clientId) await db.from("form_responses").update({ client_id: clientId }).eq("id", responseId);
    await applyProjectFields(db, form, mapping, answers, defs);
  } catch (err) {
    console.error("[forms] linking failed:", (err as Error).message);
  }

  const who = contact.name ?? contact.email ?? "Someone";
  const rows = responseRows({ created_at: new Date().toISOString(), answers, fields_snapshot: fields }, fields);
  await db.from("notifications").insert({
    user_id: form.user_id, type: "form_submitted", document_id: form.id, document_type: "form",
    title: `📝 ${who} filled in "${form.title}"`, message: `${rows.length} answers`,
  });
  await sendNotificationEmail(form.user_id, "form_submitted", {
    formId: form.id, formTitle: form.title, respondentName: who, respondentEmail: contact.email ?? "",
    formAnswerRows: rows,
  }).catch(console.error);
  await executeAutomations(form.user_id, "form_submitted", {
    formId: form.id, formTitle: form.title, responseId, respondentName: who,
    respondentEmail: contact.email ?? "", clientName: who, clientId, projectId: form.project_id,
  }).catch(console.error);

  return { status: 200, body: { ok: true, thankYouMessage: form.thank_you_message } };
}
