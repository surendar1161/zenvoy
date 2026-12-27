import { describe, expect, it } from "vitest";
import {
  FORM_HOURLY_LIMIT, IP_HOURLY_LIMIT, buildProposalBrief, canMapToCustomField, checkContact, clientPatchFromAnswers,
  isHoneypotTripped, isValidEmail, isValidFormToken, limitErrorKind, mergeClientPatch, projectFieldPatch, projectTarget,
  rateLimitDecision, responseColumns, responseRows, responsesToCsv, sanitizeFormSettings, sanitizeMapping,
} from "@/lib/forms";
import { checkSubmittedAnswers, parseFormFields, sanitizeFormFields, type FormFieldDefinition } from "@/lib/form-fields";
import type { CustomFieldDefinition } from "@/lib/custom-fields";

// Pure rules for standalone forms (PRD 38): settings, mapping, client and project
// patches, spam limits, CSV export and the proposal brief.

const text = (id: string, name: string, extra: Partial<FormFieldDefinition> = {}): FormFieldDefinition =>
  ({ id, name, field_type: "text", options: [], required: false, ...extra });

const def = (id: string, field_type: CustomFieldDefinition["field_type"], options: string[] = []): CustomFieldDefinition =>
  ({ id, entity: "project", name: `Def ${id}`, field_type, options, required: false, show_in_list: false, position: 0 });

describe("sanitizeFormSettings", () => {
  it("requires a title and trims everything", () => {
    expect(sanitizeFormSettings({ title: "  " }).ok).toBe(false);
    const r = sanitizeFormSettings({ title: " Intake ", description: "  ", thank_you_message: " Thanks " });
    expect(r).toEqual({ ok: true, value: { title: "Intake", description: null, thank_you_message: "Thanks" } });
  });
  it("rejects over-long values", () => {
    expect(sanitizeFormSettings({ title: "x".repeat(121) }).ok).toBe(false);
    expect(sanitizeFormSettings({ title: "a", description: "x".repeat(2001) }).ok).toBe(false);
    expect(sanitizeFormSettings({ title: "a", thank_you_message: "x".repeat(1001) }).ok).toBe(false);
  });
});

describe("field limit for standalone forms", () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `f${i}`, name: `Q${i}`, field_type: "text" as const, options: [], required: false }));
  it("allows 30 fields when asked, but documents keep 20", () => {
    expect(sanitizeFormFields(many, 30).ok).toBe(true);
    expect(sanitizeFormFields(many).ok).toBe(false);
    expect(parseFormFields(many, 30)).toHaveLength(30);
    expect(parseFormFields(many)).toHaveLength(20);
  });
  it("checks answers to fields past 20 when the max is 30", () => {
    const fields = many.map((f, i) => (i === 25 ? { ...f, required: true } : f));
    expect(checkSubmittedAnswers(fields, {}, 30).ok).toBe(false);
    expect(checkSubmittedAnswers(fields, { f25: "yes" }, 30).ok).toBe(true);
  });
});

describe("sanitizeMapping", () => {
  const fields = [text("a", "Company"), text("b", "Email"), { ...text("c", "Budget"), field_type: "number" as const },
    { ...text("d", "Size"), field_type: "select" as const, options: ["S", "M"] }];
  const defs = [def("n1", "number"), def("s1", "select", ["S", "M", "L"]), def("s2", "select", ["S"])];

  it("keeps valid client and project targets", () => {
    const m = sanitizeMapping({ a: "client.company", b: "client.email", c: projectTarget("n1"), d: projectTarget("s1") }, fields, defs);
    expect(m).toEqual({ a: "client.company", b: "client.email", c: "project.cf.n1", d: "project.cf.s1" });
  });
  it("drops unknown fields, unknown targets, type mismatches and duplicates", () => {
    const m = sanitizeMapping({
      zz: "client.name", a: "client.nope", c: "client.phone", d: projectTarget("s2"), b: "client.email", x: 5,
    }, fields, defs);
    expect(m).toEqual({ b: "client.email" });
    expect(sanitizeMapping({ a: "client.name", b: "client.name" }, fields, defs)).toEqual({ a: "client.name" });
  });
  it("ignores non-objects and project targets without definitions", () => {
    expect(sanitizeMapping(null, fields)).toEqual({});
    expect(sanitizeMapping([], fields)).toEqual({});
    expect(sanitizeMapping({ c: projectTarget("n1") }, fields, [])).toEqual({});
  });
  it("canMapToCustomField checks type and choices", () => {
    expect(canMapToCustomField(fields[2], defs[0])).toBe(true);
    expect(canMapToCustomField(fields[0], defs[0])).toBe(false);
    expect(canMapToCustomField(fields[3], defs[2])).toBe(false);
    expect(canMapToCustomField(fields[2], { ...defs[0], entity: "task" })).toBe(false);
  });
});

describe("client patches", () => {
  const mapping = { a: "client.company", b: "client.email", c: "client.phone" };
  it("builds a patch from non-empty answers and lowercases a valid email", () => {
    expect(clientPatchFromAnswers(mapping, { a: " Acme ", b: "Ana@Example.COM", c: "" }))
      .toEqual({ company: "Acme", email: "ana@example.com" });
    expect(clientPatchFromAnswers(mapping, { b: "not-an-email" })).toEqual({});
  });
  it("public links only fill empty columns; trusted forms overwrite; email never changes", () => {
    const existing = { company: "Old Co", phone: "", email: "x@y.com" };
    const patch = { company: "New Co", phone: "123", email: "new@y.com" };
    expect(mergeClientPatch(existing, patch, false)).toEqual({ phone: "123" });
    expect(mergeClientPatch(existing, patch, true)).toEqual({ company: "New Co", phone: "123" });
    expect(mergeClientPatch({ company: "New Co" }, { company: "New Co" }, true)).toEqual({});
  });
});

describe("projectFieldPatch", () => {
  const defs = [def("n1", "number"), def("s1", "select", ["S", "M"]), def("c1", "checkbox"), def("d1", "date")];
  const mapping = { a: "project.cf.n1", b: "project.cf.s1", c: "project.cf.c1", d: "project.cf.d1", e: "client.name" };
  it("writes validated values only", () => {
    expect(projectFieldPatch(mapping, { a: "1200", b: "M", c: true, d: "2027-01-15", e: "Ana" }, defs))
      .toEqual({ n1: 1200, s1: "M", c1: true, d1: "2027-01-15" });
    expect(projectFieldPatch(mapping, { a: "abc", b: "XL", c: "yes", d: "tomorrow" }, defs)).toEqual({});
  });
});

describe("contact, spam and limits", () => {
  it("validates name and email only when asked", () => {
    expect(checkContact(false, "", "")).toEqual({ ok: true, name: null, email: null });
    const bad = checkContact(true, "", "nope");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(["_email", "_name"]);
    expect(checkContact(true, " Ana ", " ANA@x.io ")).toEqual({ ok: true, name: "Ana", email: "ana@x.io" });
    expect(checkContact(true, "x".repeat(121), "a@b.co").ok).toBe(false);
  });
  it("emails and tokens", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("a@b")).toBe(false);
    expect(isValidEmail(42)).toBe(false);
    expect(isValidFormToken("a".repeat(64))).toBe(true);
    expect(isValidFormToken("short")).toBe(false);
    expect(isValidFormToken("a".repeat(31) + "-")).toBe(false);
  });
  it("honeypot", () => {
    expect(isHoneypotTripped("")).toBe(false);
    expect(isHoneypotTripped(undefined)).toBe(false);
    expect(isHoneypotTripped("   ")).toBe(false);
    expect(isHoneypotTripped("http://spam")).toBe(true);
  });
  it("rate limits per IP and per form", () => {
    expect(rateLimitDecision(IP_HOURLY_LIMIT - 1, 0).ok).toBe(true);
    expect(rateLimitDecision(IP_HOURLY_LIMIT, 0).ok).toBe(false);
    expect(rateLimitDecision(0, FORM_HOURLY_LIMIT).ok).toBe(false);
  });
  it("recognises the database limit errors", () => {
    expect(limitErrorKind("form_response_limit: the Free plan ...")).toBe("form_response_limit");
    expect(limitErrorKind("form_limit: the Free plan ...")).toBe("form_limit");
    expect(limitErrorKind("duplicate key")).toBeNull();
    expect(limitErrorKind(undefined)).toBeNull();
  });
});

describe("responses, CSV and the proposal brief", () => {
  const current = [text("a", "Company"), text("b", "Goals", { multiline: true })];
  const old = [text("a", "Company"), text("z", "Old question")];
  const responses = [
    { created_at: "2026-12-20T10:00:00Z", respondent_name: "Ana", respondent_email: "ana@x.io", answers: { a: "Acme", b: "Grow, fast\n\"now\"" }, fields_snapshot: current },
    { created_at: "2026-12-19T10:00:00Z", respondent_name: null, respondent_email: null, answers: { a: "=HYPERLINK(\"x\")", z: "legacy" }, fields_snapshot: old },
  ];

  it("lists current fields first, then removed ones", () => {
    const cols = responseColumns(current, responses);
    expect(cols.map(c => [c.field.id, c.removed])).toEqual([["a", false], ["b", false], ["z", true]]);
  });
  it("rows follow each response's own snapshot", () => {
    expect(responseRows(responses[1], current)).toEqual([{ label: "Company", value: "=HYPERLINK(\"x\")" }, { label: "Old question", value: "legacy" }]);
    expect(responseRows({ created_at: "", answers: { a: "Acme" } }, current)).toEqual([{ label: "Company", value: "Acme" }, { label: "Goals", value: "—" }]);
  });
  it("CSV quotes, escapes and guards against formulas", () => {
    const csv = responsesToCsv(current, responses);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("Submitted,Name,Email,Company,Goals,Old question (removed field)");
    expect(csv).toContain('"Grow, fast\n""now"""');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(lines[lines.length - 1]).toBe("");
  });
  it("builds a brief with the client name and company", () => {
    const b = buildProposalBrief("Intake", responses[0], current, { a: "client.company" });
    expect(b.clientName).toBe("Ana");
    expect(b.clientCompany).toBe("Acme");
    expect(b.brief).toContain("Client intake form: Intake");
    expect(b.brief).toContain("Company: Acme");
    expect(b.brief).toContain("Goals: Grow, fast");
  });
  it("caps the brief length", () => {
    const long = { created_at: "", answers: { b: "x".repeat(6000) }, fields_snapshot: current };
    expect(buildProposalBrief("T", long, current).brief.length).toBeLessThanOrEqual(4000);
  });
});
