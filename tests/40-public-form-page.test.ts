// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";

// UI tests in a simulated browser for standalone forms (PRD 38): the public page at
// /f/[token] (load, required fields, honeypot, submit, thank-you, closed, footer) and
// the shared field list editor. fetch is faked; no network.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("next/navigation", () => ({ useParams: () => ({ token: "t".repeat(64) }) }));

beforeAll(() => {
  window.matchMedia = window.matchMedia || ((q: string) => ({
    matches: false, media: q, onchange: null, addListener() {}, removeListener() {},
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
});

const { default: PublicFormPage } = await import("../app/f/[token]/page");
const { default: FieldListEditor } = await import("../components/FieldListEditor");

const FORM = {
  title: "Project intake", description: "A few questions", status: "open", askContact: true,
  thankYouMessage: "We will reply within a day.", brand: { companyName: "Studio" }, showBranding: true,
  fields: [
    { id: "q1", name: "Company", field_type: "text", options: [], required: true },
    { id: "q2", name: "Goals", field_type: "text", options: [], required: false, multiline: true },
  ],
};

let container: HTMLDivElement;
let root: Root;
let fetchMock: ReturnType<typeof vi.fn>;
let formResponse: Record<string, unknown>;
let submitResponse: { status: number; body: Record<string, unknown> };

const flush = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });
const button = (text: string) =>
  Array.from(document.querySelectorAll("button")).find(b => b.textContent?.includes(text)) as HTMLButtonElement | undefined;
async function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
  await act(async () => { setter.call(el, value); el.dispatchEvent(new Event("input", { bubbles: true })); });
}
async function submit() {
  await act(async () => { button("Submit")!.click(); });
  await flush();
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  formResponse = { form: FORM };
  submitResponse = { status: 200, body: { ok: true, thankYouMessage: "We will reply within a day." } };
  fetchMock = vi.fn(async (url: string) => {
    if (String(url).startsWith("/api/forms/public")) return new Response(JSON.stringify(formResponse), { status: "error" in formResponse ? 404 : 200 });
    return new Response(JSON.stringify(submitResponse.body), { status: submitResponse.status });
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
});

async function renderPage() {
  act(() => { root.render(createElement(PublicFormPage)); });
  await flush();
}

describe("public form page", () => {
  it("loads the form with its fields, contact questions and the Free footer", async () => {
    await renderPage();
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/forms/public?token=${"t".repeat(64)}`);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Project intake");
    expect(text).toContain("Your name");
    expect(text).toContain("Your email");
    expect(text).toContain("Company");
    expect(text).toContain("Made with");
    expect(document.querySelector("textarea#cff-q2")).toBeTruthy();
    // The honeypot is present but hidden from people and assistive tech.
    const trap = document.getElementById("cff-website") as HTMLInputElement;
    expect(trap.tabIndex).toBe(-1);
    expect(trap.closest('[aria-hidden="true"]')).toBeTruthy();
  });

  it("blocks submit until required fields are valid, then sends the answers and thanks", async () => {
    await renderPage();
    await submit();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Your name is required.");
    expect(text).toContain("Company is required.");

    await type(document.getElementById("cff-_name") as HTMLInputElement, "Ana");
    await type(document.getElementById("cff-_email") as HTMLInputElement, "ana@example.com");
    await type(document.getElementById("cff-q1") as HTMLInputElement, "Acme");
    await type(document.getElementById("cff-q2") as HTMLTextAreaElement, "Line one\nLine two");
    await submit();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("/api/forms/submit");
    expect(JSON.parse(init.body)).toEqual({
      token: "t".repeat(64), name: "Ana", email: "ana@example.com", website: "",
      answers: { q1: "Acme", q2: "Line one\nLine two" },
    });
    expect(document.querySelector('[data-testid="form-done"]')).toBeTruthy();
    expect(document.body.textContent).toContain("We will reply within a day.");
    expect(document.body.textContent).toContain("Acme");
  });

  it("shows server field errors and the server message", async () => {
    submitResponse = { status: 400, body: { error: "Company is required.", fieldErrors: { q1: "Company is required." } } };
    await renderPage();
    await type(document.getElementById("cff-_name") as HTMLInputElement, "Ana");
    await type(document.getElementById("cff-_email") as HTMLInputElement, "ana@example.com");
    await type(document.getElementById("cff-q1") as HTMLInputElement, "Acme");
    await submit();
    expect(document.querySelector('[data-testid="form-done"]')).toBeNull();
    expect(document.body.textContent).toContain("Company is required.");
  });

  it("shows a closed message instead of the form, and no footer for Pro", async () => {
    formResponse = { form: { ...FORM, status: "closed", showBranding: false } };
    await renderPage();
    expect(document.body.textContent).toContain("This form is closed");
    expect(button("Submit")).toBeUndefined();
    expect(document.body.textContent).not.toContain("Made with");
  });

  it("shows not available for an unknown link", async () => {
    formResponse = { error: "Form not found." };
    await renderPage();
    expect(document.body.textContent).toContain("Form not available");
  });
});

describe("FieldListEditor", () => {
  it("adds, reorders and removes fields through onChange", async () => {
    const onChange = vi.fn();
    const fields = [
      { id: "a", name: "First", field_type: "text" as const, options: [], required: false },
      { id: "b", name: "Second", field_type: "text" as const, options: [], required: false },
    ];
    act(() => { root.render(createElement(FieldListEditor, { fields, onChange, max: 3 })); });
    await act(async () => { button("Add field")!.click(); });
    expect(onChange.mock.calls[0][0]).toHaveLength(3);
    await act(async () => { (document.querySelector('[aria-label="Move field 2 up"]') as HTMLButtonElement).click(); });
    expect(onChange.mock.calls[1][0].map((f: { id: string }) => f.id)).toEqual(["b", "a"]);
    await act(async () => { (document.querySelector('[aria-label="Remove field 1"]') as HTMLButtonElement).click(); });
    expect(onChange.mock.calls[2][0].map((f: { id: string }) => f.id)).toEqual(["b"]);
    expect(document.body.textContent).not.toContain("Client details");
  });

  it("disables Add at the limit and hides editing when disabled", () => {
    const full = Array.from({ length: 3 }, (_, i) => ({ id: `f${i}`, name: `Q${i}`, field_type: "text" as const, options: [], required: false }));
    act(() => { root.render(createElement(FieldListEditor, { fields: full, onChange: () => {}, max: 3 })); });
    expect(button("Add field")!.disabled).toBe(true);
    act(() => { root.render(createElement(FieldListEditor, { fields: full, onChange: () => {}, max: 3, disabled: true })); });
    expect(button("Add field")).toBeUndefined();
  });

  it("offers the Client details preset only for an empty list", () => {
    act(() => { root.render(createElement(FieldListEditor, { fields: [], onChange: () => {}, max: 20 })); });
    expect(document.body.textContent).toContain("Client details");
    act(() => { root.render(createElement(FieldListEditor, { fields: [], onChange: () => {}, max: 20, showPreset: false })); });
    expect(document.body.textContent).not.toContain("Client details");
  });
});
