/**
 * Input form fields on proposals and contracts (PRD 11).
 *
 * The freelancer defines a short "Client details" form on a document (legal name,
 * address, tax ID, start date...). The client fills it on the signing page, and
 * signing or accepting is blocked until every required field is filled. The answers
 * are stored with the signature and, once the document is signed or accepted, the
 * database freezes both the fields and the answers (supabase/update-34-form-fields.sql).
 *
 * Storage:
 *   form_fields  jsonb  array of FormFieldDefinition, in display order
 *   form_answers jsonb  { [fieldId]: value }, written only by the sign/accept API
 *
 * Pure functions, no UI or network code, so they can be unit tested. Types and
 * value rules are shared with project/task custom fields (lib/custom-fields.ts).
 */
import {
  FIELD_TYPES, MAX_TEXT_LENGTH, formatFieldValue, normalizeCustomFields,
  sanitizeDefinitionInput, validateFieldValue,
  type CustomFieldDefinition, type CustomFieldValues, type FieldType,
} from "./custom-fields";

export { FIELD_TYPES, MAX_TEXT_LENGTH };
export type { FieldType };

export interface FormFieldDefinition {
  /** Stable id: answers are keyed by it, so renaming a field never loses data. */
  id: string;
  /** Label the client sees, e.g. "Company legal name". */
  name: string;
  field_type: FieldType;
  /** Choices for a dropdown. Empty for other types. */
  options: string[];
  required: boolean;
  /** Optional hint shown under the input. */
  help?: string;
  /** Text fields only: a multi-line box (addresses, notes) instead of one line. */
  multiline?: boolean;
}

/** Stored answers: field id -> value. Dates are "YYYY-MM-DD". */
export type FormAnswers = CustomFieldValues;

export const MAX_FORM_FIELDS = 20;
export const MAX_HELP_LENGTH = 120;
const MAX_ID_LENGTH = 64;
const ID_PATTERN = /^[A-Za-z0-9_-]+$/;

/** Ready-made fields for the one-click "Client details" form. */
export const CLIENT_DETAILS_PRESET: Omit<FormFieldDefinition, "id">[] = [
  { name: "Full legal name or company name", field_type: "text", options: [], required: true },
  { name: "Billing address", field_type: "text", options: [], required: true, multiline: true },
  { name: "Tax ID (VAT, GSTIN or EIN)", field_type: "text", options: [], required: false, help: "Leave blank if you don't have one." },
  { name: "Preferred start date", field_type: "date", options: [], required: false },
];

/** Adapt a form field to the custom-field shape so the shared value rules apply. */
function asCustomField(def: FormFieldDefinition, position: number): CustomFieldDefinition {
  return {
    id: def.id, entity: "project", name: def.name, field_type: def.field_type,
    options: def.options, required: def.required, show_in_list: false, position,
  };
}

export type DefinitionResult =
  | { ok: true; value: FormFieldDefinition }
  | { ok: false; error: string };

/** Trim and validate one field coming from the editor panel. */
export function sanitizeFormField(input: Partial<FormFieldDefinition> & { id: string }): DefinitionResult {
  const id = (input.id ?? "").trim();
  if (!id || id.length > MAX_ID_LENGTH || !ID_PATTERN.test(id)) return { ok: false, error: "This field has an invalid id." };
  const base = sanitizeDefinitionInput({
    name: input.name ?? "",
    field_type: input.field_type as FieldType,
    options: input.options,
    required: input.required,
  });
  if (!base.ok) return base;
  const help = (input.help ?? "").trim();
  if (help.length > MAX_HELP_LENGTH) return { ok: false, error: `Hints can be up to ${MAX_HELP_LENGTH} characters.` };
  const value: FormFieldDefinition = {
    id, name: base.value.name, field_type: base.value.field_type,
    options: base.value.options, required: base.value.required,
  };
  if (help) value.help = help;
  if (value.field_type === "text" && input.multiline === true) value.multiline = true;
  return { ok: true, value };
}

/** Validate the whole list before saving: every field valid, ids unique, within the limit. */
export function sanitizeFormFields(
  inputs: (Partial<FormFieldDefinition> & { id: string })[],
  max: number = MAX_FORM_FIELDS,
): { ok: true; value: FormFieldDefinition[] } | { ok: false; error: string; index?: number } {
  if (inputs.length > max) return { ok: false, error: `You can add up to ${max} fields.` };
  const seen = new Set<string>();
  const out: FormFieldDefinition[] = [];
  for (let i = 0; i < inputs.length; i++) {
    const res = sanitizeFormField(inputs[i]);
    if (!res.ok) return { ok: false, error: `Field ${i + 1}: ${res.error}`, index: i };
    if (seen.has(res.value.id)) return { ok: false, error: `Field ${i + 1}: duplicate id.`, index: i };
    seen.add(res.value.id);
    out.push(res.value);
  }
  return { ok: true, value: out };
}

/**
 * Read form_fields from a database row safely. Anything malformed is dropped rather
 * than thrown, so a bad value can never break the signing page.
 */
export function parseFormFields(raw: unknown, max: number = MAX_FORM_FIELDS): FormFieldDefinition[] {
  if (!Array.isArray(raw)) return [];
  const out: FormFieldDefinition[] = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, max)) {
    if (!item || typeof item !== "object") continue;
    const res = sanitizeFormField(item as FormFieldDefinition);
    if (res.ok && !seen.has(res.value.id)) {
      seen.add(res.value.id);
      out.push(res.value);
    }
  }
  return out;
}

/** Read form_answers from a database row. Non-objects become {}. */
export function parseFormAnswers(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

/** Field id -> error message, for every field that fails. Empty object = valid. */
export function validateFormAnswers(
  fields: FormFieldDefinition[],
  answers: Record<string, unknown> | null | undefined,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const source = answers ?? {};
  fields.forEach((f, i) => {
    const msg = validateFieldValue(asCustomField(f, i), source[f.id]);
    if (msg) errors[f.id] = msg;
  });
  return errors;
}

/** What gets stored: only known fields, typed, trimmed, empty values left out. */
export function normalizeFormAnswers(
  fields: FormFieldDefinition[],
  answers: Record<string, unknown> | null | undefined,
): FormAnswers {
  return normalizeCustomFields(fields.map(asCustomField), answers);
}

export type AnswersCheck =
  | { ok: true; answers: FormAnswers | null }
  | { ok: false; errors: Record<string, string>; message: string };

/**
 * Server-side check used by the sign and accept routes. With no fields the stored
 * answers are null; otherwise every required field must be valid.
 */
export function checkSubmittedAnswers(fieldsRaw: unknown, submitted: unknown, max: number = MAX_FORM_FIELDS): AnswersCheck {
  const fields = parseFormFields(fieldsRaw, max);
  if (fields.length === 0) return { ok: true, answers: null };
  const answers = parseFormAnswers(submitted);
  const errors = validateFormAnswers(fields, answers);
  const failed = Object.keys(errors);
  if (failed.length > 0) {
    return { ok: false, errors, message: errors[failed[0]] ?? "Please fill in the required fields." };
  }
  return { ok: true, answers: normalizeFormAnswers(fields, answers) };
}

/** Label/value pairs for showing answers on the signed document and in PDFs. */
export function answerRows(fieldsRaw: unknown, answersRaw: unknown, max: number = MAX_FORM_FIELDS): { label: string; value: string }[] {
  const fields = parseFormFields(fieldsRaw, max);
  const answers = parseFormAnswers(answersRaw);
  return fields.map((f, i) => {
    const value = formatFieldValue(asCustomField(f, i), answers[f.id]);
    return { label: f.name, value: value || "—" };
  });
}

/** True when the document has a form whose required fields are not all valid yet. */
export function hasMissingRequired(fields: FormFieldDefinition[], answers: Record<string, unknown>): boolean {
  return Object.keys(validateFormAnswers(fields, answers)).length > 0;
}

/** Postgres "undefined column": the update-34 migration has not been applied yet. */
export function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === "42703" || /form_(fields|answers).*does not exist|column .*form_(fields|answers)/i.test(err.message ?? "");
}
