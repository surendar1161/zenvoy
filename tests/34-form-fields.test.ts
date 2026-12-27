import { describe, it, expect } from "vitest";
import {
  CLIENT_DETAILS_PRESET, MAX_FORM_FIELDS, answerRows, checkSubmittedAnswers, hasMissingRequired,
  isMissingColumnError, normalizeFormAnswers, parseFormAnswers, parseFormFields, sanitizeFormField,
  sanitizeFormFields, validateFormAnswers, type FormFieldDefinition,
} from "../lib/form-fields";
import { renderContractPdf, renderProposalPdf } from "../lib/pdf/render";

// Pure unit tests for PRD 11 (input form fields): no Supabase or network needed.
const f = (over: Partial<FormFieldDefinition>): FormFieldDefinition => ({
  id: "f1", name: "Field", field_type: "text", options: [], required: false, ...over,
});

const FIELDS: FormFieldDefinition[] = [
  f({ id: "name", name: "Legal name", required: true }),
  f({ id: "start", name: "Start date", field_type: "date", required: true }),
  f({ id: "size", name: "Team size", field_type: "number" }),
  f({ id: "plan", name: "Plan", field_type: "select", options: ["Basic", "Plus"], required: true }),
  f({ id: "nda", name: "Needs NDA", field_type: "checkbox" }),
];

describe("sanitizeFormField", () => {
  it("trims and keeps a valid field", () => {
    const r = sanitizeFormField({ id: "a1", name: "  Company  ", field_type: "text", required: true, help: "  hint " });
    expect(r).toEqual({ ok: true, value: { id: "a1", name: "Company", field_type: "text", options: [], required: true, help: "hint" } });
  });
  it("rejects a missing name, bad type, bad id and long hint", () => {
    expect(sanitizeFormField({ id: "a1", name: " ", field_type: "text" }).ok).toBe(false);
    expect(sanitizeFormField({ id: "a1", name: "X", field_type: "file" as never }).ok).toBe(false);
    expect(sanitizeFormField({ id: "a b", name: "X", field_type: "text" }).ok).toBe(false);
    expect(sanitizeFormField({ id: "", name: "X", field_type: "text" }).ok).toBe(false);
    expect(sanitizeFormField({ id: "a1", name: "X", field_type: "text", help: "x".repeat(121) }).ok).toBe(false);
  });
  it("needs two distinct choices for a dropdown and dedupes them", () => {
    expect(sanitizeFormField({ id: "a", name: "P", field_type: "select", options: ["One", " one "] }).ok).toBe(false);
    const r = sanitizeFormField({ id: "a", name: "P", field_type: "select", options: ["A", "", "B", "a"] });
    expect(r.ok && r.value.options).toEqual(["A", "B"]);
  });
  it("never makes a checkbox required", () => {
    const r = sanitizeFormField({ id: "a", name: "Agree", field_type: "checkbox", required: true });
    expect(r.ok && r.value.required).toBe(false);
  });
});

describe("sanitizeFormFields", () => {
  it("rejects duplicate ids and too many fields, and reports the field number", () => {
    const dup = sanitizeFormFields([{ id: "x", name: "A", field_type: "text" }, { id: "x", name: "B", field_type: "text" }]);
    expect(dup).toMatchObject({ ok: false, index: 1 });
    const many = Array.from({ length: MAX_FORM_FIELDS + 1 }, (_, i) => ({ id: `f${i}`, name: `F${i}`, field_type: "text" as const }));
    expect(sanitizeFormFields(many).ok).toBe(false);
    const bad = sanitizeFormFields([{ id: "x", name: "", field_type: "text" }]);
    expect(bad.ok === false && bad.error).toMatch(/^Field 1:/);
  });
  it("accepts the Client details preset", () => {
    const r = sanitizeFormFields(CLIENT_DETAILS_PRESET.map((p, i) => ({ ...p, id: `p${i}` })));
    expect(r.ok).toBe(true);
  });
});

describe("parseFormFields / parseFormAnswers", () => {
  it("drops malformed entries instead of throwing", () => {
    expect(parseFormFields(null)).toEqual([]);
    expect(parseFormFields("nope")).toEqual([]);
    const parsed = parseFormFields([null, 5, { id: "ok", name: "Good", field_type: "text" }, { id: "ok", name: "Dup", field_type: "text" }, { name: "no id" }]);
    expect(parsed.map(p => p.name)).toEqual(["Good"]);
  });
  it("caps the list at the maximum", () => {
    const raw = Array.from({ length: 30 }, (_, i) => ({ id: `f${i}`, name: `F${i}`, field_type: "text" }));
    expect(parseFormFields(raw)).toHaveLength(MAX_FORM_FIELDS);
  });
  it("only accepts objects as answers", () => {
    expect(parseFormAnswers(null)).toEqual({});
    expect(parseFormAnswers([1, 2])).toEqual({});
    expect(parseFormAnswers({ a: 1 })).toEqual({ a: 1 });
  });
});

describe("validateFormAnswers", () => {
  it("lists every required field that is empty", () => {
    const errors = validateFormAnswers(FIELDS, {});
    expect(Object.keys(errors).sort()).toEqual(["name", "plan", "start"]);
    expect(errors.name).toBe("Legal name is required.");
    expect(hasMissingRequired(FIELDS, {})).toBe(true);
  });
  it("checks value shapes", () => {
    const errors = validateFormAnswers(FIELDS, { name: "Acme", start: "2026-02-30", size: "lots", plan: "Gold" });
    expect(errors).toEqual({
      start: "Start date must be a valid date.",
      size: "Team size must be a number.",
      plan: "Pick one of the choices for Plan.",
    });
  });
  it("passes a complete, valid set", () => {
    const answers = { name: "Acme Ltd", start: "2027-01-15", size: "12", plan: "Plus", nda: true };
    expect(validateFormAnswers(FIELDS, answers)).toEqual({});
    expect(hasMissingRequired(FIELDS, answers)).toBe(false);
  });
  it("treats whitespace as empty", () => {
    expect(validateFormAnswers([FIELDS[0]], { name: "   " })).toEqual({ name: "Legal name is required." });
  });
});

describe("normalizeFormAnswers", () => {
  it("types values, trims text, drops unknown keys and empty values", () => {
    const out = normalizeFormAnswers(FIELDS, {
      name: "  Acme  ", start: "2027-01-15T00:00:00Z", size: "12", plan: "Plus", nda: false, injected: "x",
    });
    expect(out).toEqual({ name: "Acme", start: "2027-01-15", size: 12, plan: "Plus" });
  });
});

describe("checkSubmittedAnswers (used by the sign and accept routes)", () => {
  it("returns null answers when the document has no form", () => {
    expect(checkSubmittedAnswers([], { anything: 1 })).toEqual({ ok: true, answers: null });
    expect(checkSubmittedAnswers(undefined, undefined)).toEqual({ ok: true, answers: null });
  });
  it("blocks signing when a required field is missing, with field errors", () => {
    const r = checkSubmittedAnswers(FIELDS, { name: "Acme" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.errors).sort()).toEqual(["plan", "start"]);
      expect(r.message).toMatch(/required/);
    }
  });
  it("blocks when no answers are sent at all, or answers are not an object", () => {
    expect(checkSubmittedAnswers(FIELDS, undefined).ok).toBe(false);
    expect(checkSubmittedAnswers(FIELDS, "Acme").ok).toBe(false);
  });
  it("returns the normalized answers to store", () => {
    const r = checkSubmittedAnswers(FIELDS, { name: "Acme", start: "2027-01-15", plan: "Basic", extra: "dropped" });
    expect(r).toEqual({ ok: true, answers: { name: "Acme", start: "2027-01-15", plan: "Basic" } });
  });
});

describe("answerRows", () => {
  it("formats answers for display in field order, with a dash for blanks", () => {
    const rows = answerRows(FIELDS, { name: "Acme", start: "2027-01-15", plan: "Plus", nda: true });
    expect(rows).toEqual([
      { label: "Legal name", value: "Acme" },
      { label: "Start date", value: "Jan 15, 2027" },
      { label: "Team size", value: "—" },
      { label: "Plan", value: "Plus" },
      { label: "Needs NDA", value: "Yes" },
    ]);
  });
  it("is empty without fields", () => {
    expect(answerRows(null, { a: 1 })).toEqual([]);
  });
});

describe("isMissingColumnError", () => {
  it("recognises the undefined-column error from before update-34 is applied", () => {
    expect(isMissingColumnError({ code: "42703", message: "column proposals.form_fields does not exist" })).toBe(true);
    expect(isMissingColumnError({ message: "column contracts.form_answers does not exist" })).toBe(true);
    expect(isMissingColumnError({ code: "PGRST116", message: "no rows" })).toBe(false);
    expect(isMissingColumnError(null)).toBe(false);
  });
});

describe("PDFs include the client details once signed", () => {
  const answers = { name: "Acme (Pvt) Ltd", start: "2027-01-15", plan: "Plus" };
  const text = (buf: Buffer) => buf.toString("latin1");

  it("adds a Client details section to a signed proposal", () => {
    const pdf = text(renderProposalPdf({
      id: "p1", created_at: "2026-12-01", proposal_text: "## Scope\nWork", freelancer_name: "Sam", freelancer_title: "Dev",
      freelancer_email: "s@example.com", client_name: "Acme", client_company: "Acme", project_type: "Site",
      currency: "USD", total_budget: 1000, deposit_amount: 0, tiers: null, add_ons: null, milestones: null,
      brand_snapshot: null, signed_at: "2026-12-20T10:00:00Z", signer_name: "Ana", accepted_at: null,
      form_fields: FIELDS, form_answers: answers,
    }));
    expect(pdf).toContain("Client details");
    expect(pdf).toContain("Legal name: Acme \\(Pvt\\) Ltd");
    expect(pdf).toContain("Start date: Jan 15, 2027");
  });

  it("adds it to a signed contract, and leaves unsigned or form-less ones alone", () => {
    const base = {
      id: "c1", contract_type_name: "Service Agreement", governing_law: "India",
      party_a_name: "Sam", party_a_role: null, party_a_address: null,
      party_b_name: "Acme", party_b_role: null, party_b_address: null,
      contract_text: "Terms", status: "signed", signed_at: "2026-12-20T10:00:00Z", signer_name: "Ana",
      created_at: "2026-12-01",
    };
    expect(text(renderContractPdf({ ...base, form_fields: FIELDS, form_answers: answers }))).toContain("Client details");
    expect(text(renderContractPdf({ ...base, form_fields: [], form_answers: null }))).not.toContain("Client details");
    expect(text(renderContractPdf({ ...base, status: "reviewed", signed_at: null, form_fields: FIELDS, form_answers: answers }))).not.toContain("Client details");
  });
});

describe("multi-line text fields", () => {
  it("keeps multiline only on text fields", () => {
    const text = sanitizeFormField({ id: "a", name: "Address", field_type: "text", multiline: true });
    expect(text.ok && text.value.multiline).toBe(true);
    const date = sanitizeFormField({ id: "b", name: "Start", field_type: "date", multiline: true });
    expect(date.ok && "multiline" in date.value).toBe(false);
    const plain = sanitizeFormField({ id: "c", name: "Name", field_type: "text" });
    expect(plain.ok && "multiline" in plain.value).toBe(false);
  });
  it("the preset's billing address is multi-line", () => {
    expect(CLIENT_DETAILS_PRESET.find(p => p.name === "Billing address")?.multiline).toBe(true);
  });
  it("keeps line breaks in stored answers and prints each line in the PDF", () => {
    const fields = [f({ id: "addr", name: "Billing address", multiline: true, required: true })];
    const stored = normalizeFormAnswers(fields, { addr: "  12 Main St\nPune 411001  " });
    expect(stored).toEqual({ addr: "12 Main St\nPune 411001" });
    const pdf = renderContractPdf({
      id: "c1", contract_type_name: "Service Agreement", governing_law: "India",
      party_a_name: "Sam", party_a_role: null, party_a_address: null,
      party_b_name: "Acme", party_b_role: null, party_b_address: null,
      contract_text: "Terms", status: "signed", signed_at: "2026-12-20T10:00:00Z", signer_name: "Ana",
      created_at: "2026-12-01", form_fields: fields, form_answers: stored,
    }).toString("latin1");
    expect(pdf).toContain("(Billing address: 12 Main St)");
    expect(pdf).toContain("(Pune 411001)");
  });
});
