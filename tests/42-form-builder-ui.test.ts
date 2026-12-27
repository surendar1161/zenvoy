// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";

// UI tests for the drag-and-drop form builder in a simulated browser: real dnd-kit
// pointer drags from the field-type sidebar into the list and between questions,
// click-to-add, the drop line, and the full-form state. jsdom has no layout, so
// each row, the drop area and each sidebar card get a fixed position below.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ROW_H = 60;
beforeAll(() => {
  window.matchMedia = window.matchMedia || ((q: string) => ({
    matches: false, media: q, onchange: null, addListener() {}, removeListener() {},
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  if (!("PointerEvent" in window)) {
    class PE extends MouseEvent {
      isPrimary: boolean; pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.isPrimary = init.isPrimary ?? true; this.pointerId = init.pointerId ?? 1; }
    }
    (window as unknown as { PointerEvent: unknown }).PointerEvent = PE;
    (globalThis as unknown as { PointerEvent: unknown }).PointerEvent = PE;
  }
  // Fake layout: question rows stacked from y=0, the drop area under them, sidebar cards at x=800.
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const rect = (x: number, y: number, w: number, h: number) =>
      ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON() {} }) as DOMRect;
    const row = this.closest?.('[data-testid="field-row"]');
    if (row && row === this) {
      const rows = Array.from(document.querySelectorAll('[data-testid="field-row"]'));
      return rect(0, rows.indexOf(row) * ROW_H, 600, ROW_H - 10);
    }
    if ((this as HTMLElement).dataset?.testid === "canvas-drop-zone") {
      return rect(0, document.querySelectorAll('[data-testid="field-row"]').length * ROW_H, 600, 50);
    }
    const card = this.closest?.('[data-testid^="palette-"]');
    if (card) {
      const cards = Array.from(document.querySelectorAll('[data-testid^="palette-"]'));
      return rect(800, cards.indexOf(card) * 50, 240, 40);
    }
    return rect(0, 0, 0, 0);
  };
});

const { default: FormBuilder } = await import("../components/FormBuilder");
type Draft = import("../components/FieldListEditor").FieldDraft;

const start: Draft[] = ["a", "b", "c"].map(id => ({ id, name: `Q ${id}`, field_type: "text", options: [], required: false }));
let latest: Draft[] = [];
let container: HTMLDivElement;
let root: Root;

function Harness({ initial, max }: { initial: Draft[]; max: number }) {
  const [fields, setFields] = useState(initial);
  latest = fields;
  return createElement(FormBuilder, { fields, max, onChange: (next: Draft[]) => { latest = next; setFields(next); } });
}
function render(initial: Draft[] = start, max = 30) {
  act(() => { root.render(createElement(Harness, { initial, max })); });
}
const order = () => latest.map(f => f.id);
const centre = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
const row = (id: string) => document.querySelector(`[data-field-id="${id}"]`)!;
const card = (key: string) => document.querySelector(`[data-testid="palette-${key}"]`)!;
const handle = (id: string) => row(id).querySelector('[aria-label^="Drag to reorder"]') as HTMLElement;
const cardGrip = (key: string) => card(key).querySelector('[aria-label^="Drag "]') as HTMLElement;

async function pointer(type: string, target: EventTarget, x: number, y: number) {
  await act(async () => {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, isPrimary: true }));
  });
}
async function drag(from: HTMLElement, to: { x: number; y: number }, { drop = true } = {}) {
  const s = centre(from);
  await pointer("pointerdown", from, s.x, s.y);
  await pointer("pointermove", document, s.x + 10, s.y + 10);
  await pointer("pointermove", document, to.x, to.y);
  await pointer("pointermove", document, to.x + 1, to.y);
  if (drop) await endDrag(to.x + 1, to.y);
}
/**
 * Release. dnd-kit blocks clicks for 50 ms after a drag ends (it removes its
 * click guard on a timer), so wait that out before the next interaction.
 */
async function endDrag(x: number, y: number) {
  await pointer("pointerup", document, x, y);
  await act(async () => { await new Promise(r => setTimeout(r, 60)); });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("form builder", () => {
  it("shows the field-type sidebar with every card and the drop area", () => {
    render();
    const palette = document.querySelector('[data-testid="field-palette"]')!;
    expect(palette.getAttribute("aria-label")).toBe("Field types");
    for (const label of ["Short text", "Long text", "Number", "Date", "Dropdown", "Checkbox", "Client details set"]) {
      expect(palette.textContent).toContain(label);
    }
    expect(document.querySelector('[data-testid="canvas-drop-zone"]')?.textContent).toContain("Drag a field type here");
  });

  it("dragging a card onto a question inserts it before that question", async () => {
    render();
    await drag(cardGrip("number"), centre(row("b")));
    expect(order()).toHaveLength(4);
    expect(order()[0]).toBe("a");
    expect(latest[1].field_type).toBe("number");
    expect(order().slice(2)).toEqual(["b", "c"]);
  });

  it("dragging a card onto the drop area adds it at the end", async () => {
    render();
    await drag(cardGrip("long-text"), centre(document.querySelector('[data-testid="canvas-drop-zone"]')!));
    expect(order().slice(0, 3)).toEqual(["a", "b", "c"]);
    expect(latest[3]).toMatchObject({ field_type: "text", multiline: true, name: "Long answer" });
  });

  it("shows the blue drop line while a card hovers over a question, and clears it on drop", async () => {
    render();
    await drag(cardGrip("date"), centre(row("c")), { drop: false });
    const line = document.querySelector('[data-testid="drop-line"]');
    expect(line).toBeTruthy();
    expect(row("c").contains(line)).toBe(true);
    await endDrag(300, centre(row("c")).y);
    expect(document.querySelector('[data-testid="drop-line"]')).toBeNull();
  });

  it("dragging a question's handle reorders the questions", async () => {
    render();
    await drag(handle("a"), centre(row("c")));
    expect(order()).toEqual(["b", "c", "a"]);
    await drag(handle("a"), centre(row("b")));
    expect(order()).toEqual(["a", "b", "c"]);
  });

  it("a drop outside the form changes nothing", async () => {
    render();
    await drag(cardGrip("number"), { x: 2000, y: 2000 });
    expect(order()).toEqual(["a", "b", "c"]);
  });

  it("clicking a card or its + button adds it at the end", async () => {
    render();
    await act(async () => { cardGrip("checkbox").click(); });
    expect(latest[3].field_type).toBe("checkbox");
    await act(async () => { (card("dropdown").querySelector('[aria-label="Add Dropdown"]') as HTMLElement).click(); });
    expect(latest[4]).toMatchObject({ field_type: "select", options: ["Option 1", "Option 2"] });
  });

  it("the preset card adds the four client-details questions", async () => {
    render([]);
    await act(async () => { (card("client-details").querySelector('[aria-label="Add Client details set"]') as HTMLElement).click(); });
    expect(latest.map(f => f.name)).toEqual(["Full legal name or company name", "Billing address", "Tax ID (VAT, GSTIN or EIN)", "Preferred start date"]);
  });

  it("a full form disables the cards and explains why, but still reorders", async () => {
    render(start, 3);
    expect((card("number").querySelector('[aria-label="Add Number"]') as HTMLButtonElement).disabled).toBe(true);
    expect(document.querySelector('[data-testid="canvas-drop-zone"]')?.textContent).toContain("maximum of 3");
    await drag(cardGrip("number"), centre(row("a")));
    expect(order()).toEqual(["a", "b", "c"]);
    await drag(handle("c"), centre(row("a")));
    expect(order()).toEqual(["c", "a", "b"]);
  });

  it("handles and cards are keyboard-focusable drag buttons", () => {
    render();
    expect(handle("a").getAttribute("aria-roledescription")).toBe("sortable");
    expect(cardGrip("number").getAttribute("role")).toBe("button");
    expect(cardGrip("number").getAttribute("tabindex")).toBe("0");
  });
});
