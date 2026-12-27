// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";

// UI test for PRD 11 in a simulated browser: the real SignatureBlock must show the
// "Your details" form, keep signing and accepting blocked until required fields
// are filled, and send the answers to the API. fetch is faked; no network.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  // jsdom lacks these browser APIs that Ant Design and the signature canvas use.
  window.matchMedia = window.matchMedia || ((q: string) => ({
    matches: false, media: q, onchange: null, addListener() {}, removeListener() {},
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  HTMLCanvasElement.prototype.getContext = (() => ({
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, clearRect() {},
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

const { default: SignatureBlock } = await import("../components/SignatureBlock");

const FIELDS = [
  { id: "legal", name: "Company legal name", field_type: "text", options: [], required: true },
  { id: "start", name: "Preferred start date", field_type: "date", options: [], required: false },
];

let container: HTMLDivElement;
let root: Root;
let fetchMock: ReturnType<typeof vi.fn>;

function render(props: Record<string, unknown>) {
  act(() => {
    root.render(createElement(SignatureBlock, { documentId: "d1", documentType: "proposal", clientName: "Ana", ...props }));
  });
}
const byText = (text: string) =>
  Array.from(document.querySelectorAll("button")).find(b => b.textContent?.includes(text)) as HTMLButtonElement | undefined;
async function click(el: Element | undefined | null) {
  expect(el, "element to click").toBeTruthy();
  await act(async () => { (el as HTMLElement).click(); });
}
async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const modalOpen = () => !!document.querySelector('input[placeholder="Your full legal name"]');

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true, signedAt: "2026-12-26T10:00:00Z" }), { status: 200 }));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
});

describe("SignatureBlock with a client form", () => {
  it("shows the Your details form with required and optional labels", () => {
    render({ formFields: FIELDS });
    const form = document.querySelector('[data-testid="client-form-fields"]');
    expect(form).toBeTruthy();
    expect(document.body.textContent).toContain("Your details");
    expect(document.body.textContent).toContain("Company legal name");
    expect(document.body.textContent).toContain("(optional)");
  });

  it("blocks Sign until the required field is filled, then sends the answers", async () => {
    render({ formFields: FIELDS });
    await click(byText("Sign This Proposal"));
    expect(modalOpen()).toBe(false);
    expect(document.body.textContent).toContain("Company legal name is required.");

    await type(document.getElementById("cff-legal") as HTMLInputElement, "Acme Ltd");
    expect(document.body.textContent).not.toContain("Company legal name is required.");
    await click(byText("Sign This Proposal"));
    expect(modalOpen()).toBe(true);

    await type(document.querySelector('input[placeholder="Your full legal name"]') as HTMLInputElement, "Ana Silva");
    await click(byText("Sign & Accept"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/sign-document");
    expect(JSON.parse(init.body as string)).toMatchObject({ signerName: "Ana Silva", formAnswers: { legal: "Acme Ltd" } });
    // Signed state shows the answers as part of the record.
    expect(document.querySelector('[data-testid="form-answers"]')?.textContent).toContain("Acme Ltd");
  });

  it("blocks Accept Without Signing too, and sends answers when complete", async () => {
    render({ formFields: FIELDS });
    await click(byText("Accept Without Signing"));
    expect(fetchMock).not.toHaveBeenCalled();
    await type(document.getElementById("cff-legal") as HTMLInputElement, "Acme Ltd");
    await click(byText("Accept Without Signing"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/accept-document");
    expect(JSON.parse(init.body as string).formAnswers).toEqual({ legal: "Acme Ltd" });
  });

  it("shows the server's field errors on the form", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      error: "Company legal name is required.", fieldErrors: { legal: "Server says no." },
    }), { status: 400 }));
    render({ formFields: FIELDS });
    await type(document.getElementById("cff-legal") as HTMLInputElement, "Acme");
    await click(byText("Sign This Proposal"));
    await type(document.querySelector('input[placeholder="Your full legal name"]') as HTMLInputElement, "Ana");
    await click(byText("Sign & Accept"));
    // The modal is closed in state too, but jsdom renders a closed antd Modal the same
    // as an open one, so only the visible error is asserted here.
    expect(document.body.textContent).toContain("Server says no.");
    expect(document.querySelector('[data-testid="form-answers"]')).toBeNull();
  });

  it("works exactly as before when the document has no form", async () => {
    render({});
    expect(document.querySelector('[data-testid="client-form-fields"]')).toBeNull();
    await click(byText("Sign This Proposal"));
    expect(modalOpen()).toBe(true);
    await type(document.querySelector('input[placeholder="Your full legal name"]') as HTMLInputElement, "Ana");
    await click(byText("Sign & Accept"));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body).not.toHaveProperty("formAnswers");
  });

  it("uses a multi-line box for multi-line text fields and sends the line breaks", async () => {
    render({ formFields: [{ id: "addr", name: "Billing address", field_type: "text", options: [], required: true, multiline: true }] });
    const box = document.getElementById("cff-addr") as HTMLTextAreaElement;
    expect(box.tagName).toBe("TEXTAREA");
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    await act(async () => { setter.call(box, "12 Main St\nPune"); box.dispatchEvent(new Event("input", { bubbles: true })); });
    await click(byText("Accept Without Signing"));
    expect(JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string).formAnswers).toEqual({ addr: "12 Main St\nPune" });
  });

  it("shows stored answers on an already-signed document", () => {
    render({ formFields: FIELDS, formAnswers: { legal: "Acme Ltd", start: "2027-01-15" }, alreadySigned: true, signerName: "Ana" });
    const view = document.querySelector('[data-testid="form-answers"]');
    expect(view?.textContent).toContain("Acme Ltd");
    expect(view?.textContent).toContain("Jan 15, 2027");
    expect(byText("Sign This Proposal")).toBeUndefined();
  });
});
