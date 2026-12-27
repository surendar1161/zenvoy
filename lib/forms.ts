/**
 * Standalone forms (PRD 38): settings, answer mapping, CSV export and the
 * proposal brief. Pure functions with no UI or network code, so they can be unit
 * tested; database access lives in lib/forms-server.ts and the dashboard pages.
 *
 * Field types and answer validation are shared with document forms (lib/form-fields.ts).
 * Answers are keyed by field id. Each response also stores the field list it was
 * submitted with (fields_snapshot), so editing a form never makes old answers unreadable.
 */
import { formatFieldValue, validateFieldValue, type CustomFieldDefinition } from "./custom-fields";
import { parseFormAnswers, parseFormFields, type FormFieldDefinition } from "./form-fields";

export const MAX_STANDALONE_FIELDS = 30;
export const FREE_FORM_LIMIT = 1;
export const FREE_MONTHLY_RESPONSES = 25;
/** Spam limits for the public submit route. */
export const IP_HOURLY_LIMIT = 10;
export const FORM_HOURLY_LIMIT = 100;
export const MAX_SUBMIT_BYTES = 64 * 1024;

export const MAX_TITLE_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_THANKS_LENGTH = 1000;
export const MAX_CONTACT_LENGTH = 120;

export type FormStatus = "open" | "closed" | "archived";

export interface FormSettingsInput {
  title?: string | null;
  description?: string | null;
  thank_you_message?: string | null;
}

export type SettingsResult =
  | { ok: true; value: { title: string; description: string | null; thank_you_message: string | null } }
  | { ok: false; error: string };

export function sanitizeFormSettings(input: FormSettingsInput): SettingsResult {
  const title = (input.title ?? "").trim();
  if (!title) return { ok: false, error: "Give the form a title." };
  if (title.length > MAX_TITLE_LENGTH) return { ok: false, error: `Titles can be up to ${MAX_TITLE_LENGTH} characters.` };
  const description = (input.description ?? "").trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) return { ok: false, error: `The description can be up to ${MAX_DESCRIPTION_LENGTH} characters.` };
  const thanks = (input.thank_you_message ?? "").trim();
  if (thanks.length > MAX_THANKS_LENGTH) return { ok: false, error: `The thank-you message can be up to ${MAX_THANKS_LENGTH} characters.` };
  return { ok: true, value: { title, description: description || null, thank_you_message: thanks || null } };
}

// ── Mapping answers to the client record and project custom fields ─────────

export const CLIENT_TARGETS = [
  { value: "client.name", label: "Client name" },
  { value: "client.company", label: "Client company" },
  { value: "client.email", label: "Client email" },
  { value: "client.phone", label: "Client phone" },
  { value: "client.website", label: "Client website" },
  { value: "client.address", label: "Client address" },
  { value: "client.city", label: "Client city" },
] as const;

export type ClientColumn = "name" | "company" | "email" | "phone" | "website" | "address" | "city";
export type FieldMapping = Record<string, string>;

const CLIENT_COLUMNS = new Set<ClientColumn>(["name", "company", "email", "phone", "website", "address", "city"]);
const PROJECT_PREFIX = "project.cf.";

export function projectTarget(defId: string): string {
  return `${PROJECT_PREFIX}${defId}`;
}

function clientColumnOf(target: string): ClientColumn | null {
  if (!target.startsWith("client.")) return null;
  const col = target.slice(7) as ClientColumn;
  return CLIENT_COLUMNS.has(col) ? col : null;
}

/** A form field can feed a project custom field only when the types agree. */
export function canMapToCustomField(field: FormFieldDefinition, def: CustomFieldDefinition): boolean {
  if (def.entity !== "project") return false;
  if (field.field_type !== def.field_type) return false;
  if (field.field_type === "select") return field.options.every(o => def.options.includes(o));
  return true;
}

/**
 * Keep only mappings that point from an existing field to a valid target. Client
 * fields take text answers only; each target is used at most once (first wins).
 */
export function sanitizeMapping(
  raw: unknown,
  fields: FormFieldDefinition[],
  projectDefs: CustomFieldDefinition[] = [],
): FieldMapping {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const byId = new Map(fields.map(f => [f.id, f]));
  const defs = new Map(projectDefs.map(d => [d.id, d]));
  const used = new Set<string>();
  const out: FieldMapping = {};
  for (const [fieldId, target] of Object.entries(raw as Record<string, unknown>)) {
    const field = byId.get(fieldId);
    if (!field || typeof target !== "string" || used.has(target)) continue;
    const col = clientColumnOf(target);
    if (col) {
      if (field.field_type !== "text") continue;
    } else if (target.startsWith(PROJECT_PREFIX)) {
      const def = defs.get(target.slice(PROJECT_PREFIX.length));
      if (!def || !canMapToCustomField(field, def)) continue;
    } else {
      continue;
    }
    used.add(target);
    out[fieldId] = target;
  }
  return out;
}

export type ClientPatch = Partial<Record<ClientColumn, string>>;

/** Client columns to write from the answers, using the mapping. Empty answers are skipped. */
export function clientPatchFromAnswers(mapping: FieldMapping, answers: Record<string, unknown>): ClientPatch {
  const patch: ClientPatch = {};
  for (const [fieldId, target] of Object.entries(mapping)) {
    const col = clientColumnOf(target);
    if (!col) continue;
    const v = answers[fieldId];
    if (typeof v !== "string" || !v.trim()) continue;
    const value = v.trim();
    if (col === "email") {
      if (!isValidEmail(value)) continue;
      patch.email = value.toLowerCase();
    } else {
      patch[col] = value;
    }
  }
  return patch;
}

/**
 * What to write onto an existing client. From a public link (anyone could submit)
 * only empty columns are filled; from a trusted context (portal or project form)
 * answers overwrite. The email is never changed on an existing client.
 */
export function mergeClientPatch(
  existing: Partial<Record<ClientColumn, string | null>>,
  patch: ClientPatch,
  overwrite: boolean,
): ClientPatch {
  const out: ClientPatch = {};
  for (const [col, value] of Object.entries(patch) as [ClientColumn, string][]) {
    if (col === "email") continue;
    const current = (existing[col] ?? "").toString().trim();
    if (overwrite ? current !== value : !current) out[col] = value;
  }
  return out;
}

/** Project custom field values to merge in, validated against the definitions. */
export function projectFieldPatch(
  mapping: FieldMapping,
  answers: Record<string, unknown>,
  defs: CustomFieldDefinition[],
): Record<string, string | number | boolean> {
  const byId = new Map(defs.map(d => [d.id, d]));
  const out: Record<string, string | number | boolean> = {};
  for (const [fieldId, target] of Object.entries(mapping)) {
    if (!target.startsWith(PROJECT_PREFIX)) continue;
    const def = byId.get(target.slice(PROJECT_PREFIX.length));
    if (!def) continue;
    const v = answers[fieldId];
    if (v === undefined || v === null || v === "") continue;
    if (def.field_type === "checkbox") { if (typeof v === "boolean") out[def.id] = v; continue; }
    if (validateFieldValue({ ...def, required: false }, v)) continue;
    out[def.id] = def.field_type === "number" ? Number(v) : (v as string);
  }
  return out;
}

// ── Contact, spam and limits ────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function isValidEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && EMAIL_RE.test(value.trim());
}

export type ContactResult =
  | { ok: true; name: string | null; email: string | null }
  | { ok: false; errors: Record<string, string> };

/** Name and email asked by the form itself ("Your name", "Your email"). */
export function checkContact(askContact: boolean, name: unknown, email: unknown): ContactResult {
  const n = typeof name === "string" ? name.trim() : "";
  const e = typeof email === "string" ? email.trim() : "";
  if (!askContact) return { ok: true, name: null, email: null };
  const errors: Record<string, string> = {};
  if (!n) errors._name = "Your name is required.";
  else if (n.length > MAX_CONTACT_LENGTH) errors._name = `Your name can be up to ${MAX_CONTACT_LENGTH} characters.`;
  if (!e) errors._email = "Your email is required.";
  else if (!isValidEmail(e)) errors._email = "Enter a valid email address.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, name: n, email: e.toLowerCase() };
}

/** Hidden field bots fill in; people never see it. */
export function isHoneypotTripped(value: unknown): boolean {
  return typeof value === "string" ? value.trim() !== "" : value != null && value !== false;
}

export function rateLimitDecision(ipLastHour: number, formLastHour: number): { ok: true } | { ok: false; error: string } {
  if (ipLastHour >= IP_HOURLY_LIMIT) return { ok: false, error: "Too many submissions from your network. Please try again in an hour." };
  if (formLastHour >= FORM_HOURLY_LIMIT) return { ok: false, error: "This form is getting a lot of submissions. Please try again later." };
  return { ok: true };
}

export type LimitKind = "form_limit" | "form_response_limit";
export function limitErrorKind(message: string | null | undefined): LimitKind | null {
  if (!message) return null;
  if (message.includes("form_response_limit")) return "form_response_limit";
  if (message.includes("form_limit")) return "form_limit";
  return null;
}

export function isValidFormToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9]{32,64}$/.test(value);
}

// ── Reading responses ───────────────────────────────────────────────────────

export interface ResponseLike {
  created_at: string;
  respondent_name?: string | null;
  respondent_email?: string | null;
  answers: unknown;
  fields_snapshot?: unknown;
}

/**
 * Columns for a responses table: the form's current fields first, then fields
 * that only exist in older responses (removed since), marked as removed.
 */
export function responseColumns(currentFields: unknown, responses: ResponseLike[]): { field: FormFieldDefinition; removed: boolean }[] {
  const current = parseFormFields(currentFields, MAX_STANDALONE_FIELDS);
  const cols = current.map(field => ({ field, removed: false }));
  const seen = new Set(current.map(f => f.id));
  for (const r of responses) {
    for (const f of parseFormFields(r.fields_snapshot, MAX_STANDALONE_FIELDS)) {
      if (!seen.has(f.id)) { seen.add(f.id); cols.push({ field: f, removed: true }); }
    }
  }
  return cols;
}

/** Display text for one answer. */
export function formatAnswer(field: FormFieldDefinition, value: unknown): string {
  return formatFieldValue({
    id: field.id, entity: "project", name: field.name, field_type: field.field_type,
    options: field.options, required: false, show_in_list: false, position: 0,
  }, value);
}

/** Label/value rows for one response, in its own snapshot order (falls back to the current fields). */
export function responseRows(response: ResponseLike, currentFields: unknown): { label: string; value: string }[] {
  const snapshot = parseFormFields(response.fields_snapshot, MAX_STANDALONE_FIELDS);
  const fields = snapshot.length ? snapshot : parseFormFields(currentFields, MAX_STANDALONE_FIELDS);
  const answers = parseFormAnswers(response.answers);
  return fields.map(f => ({ label: f.name, value: formatAnswer(f, answers[f.id]) || "—" }));
}

function csvCell(value: string): string {
  // Spreadsheet formula injection: a cell starting with = + - @ (or tab/CR) would run as a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function responsesToCsv(currentFields: unknown, responses: ResponseLike[]): string {
  const cols = responseColumns(currentFields, responses);
  const header = ["Submitted", "Name", "Email", ...cols.map(c => (c.removed ? `${c.field.name} (removed field)` : c.field.name))];
  const lines = [header.map(csvCell).join(",")];
  for (const r of responses) {
    const answers = parseFormAnswers(r.answers);
    const row = [
      new Date(r.created_at).toISOString(),
      r.respondent_name ?? "",
      r.respondent_email ?? "",
      ...cols.map(c => formatAnswer(c.field, answers[c.field.id])),
    ];
    lines.push(row.map(v => csvCell(String(v))).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

// ── Draft a proposal from a response ────────────────────────────────────────

const MAX_BRIEF_LENGTH = 4000;

/**
 * Text for the proposal generator's project description, plus the client name and
 * company, from a response. Uses mapped client fields when present.
 */
export function buildProposalBrief(
  formTitle: string,
  response: ResponseLike,
  currentFields: unknown,
  mapping: FieldMapping = {},
): { clientName: string; clientCompany: string; brief: string } {
  const answers = parseFormAnswers(response.answers);
  const patch = clientPatchFromAnswers(mapping, answers);
  const rows = responseRows(response, currentFields).filter(r => r.value !== "—");
  const lines = [`Client intake form: ${formTitle}`, "", ...rows.map(r => `${r.label}: ${r.value}`)];
  let brief = lines.join("\n");
  if (brief.length > MAX_BRIEF_LENGTH) brief = `${brief.slice(0, MAX_BRIEF_LENGTH - 1)}…`;
  return {
    clientName: patch.name ?? response.respondent_name ?? "",
    clientCompany: patch.company ?? "",
    brief,
  };
}
