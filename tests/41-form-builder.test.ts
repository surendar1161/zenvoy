import { describe, expect, it } from "vitest";
import { CANVAS_ID, PALETTE_ITEMS, moveItem, paletteId, paletteItemFor, resolveDrop } from "@/lib/form-builder";
import { sanitizeFormFields, type FormFieldDefinition } from "@/lib/form-fields";

// Drop rules for the drag-and-drop form builder: sidebar cards insert where they
// are dropped, questions reorder, the field limit is respected.

type F = FormFieldDefinition;
const f = (id: string): F => ({ id, name: id.toUpperCase(), field_type: "text", options: [], required: false });
let n = 0;
const make = (t: Omit<F, "id">): F => ({ ...t, id: `new${++n}` });
const ids = (r: { fields: F[] }) => r.fields.map(x => x.id);

describe("palette items", () => {
  it("every card makes fields that pass the same validation as saving", () => {
    for (const item of PALETTE_ITEMS) {
      const fields = item.fields.map((t, i) => ({ ...t, id: `${item.key}-${i}` }));
      expect(sanitizeFormFields(fields, 30).ok, item.key).toBe(true);
    }
  });
  it("covers every field type, long text is multi-line and the dropdown has choices", () => {
    const types = new Set(PALETTE_ITEMS.flatMap(p => p.fields.map(x => x.field_type)));
    expect([...types].sort()).toEqual(["checkbox", "date", "number", "select", "text"]);
    expect(paletteItemFor(paletteId("long-text"))?.fields[0].multiline).toBe(true);
    expect(paletteItemFor(paletteId("dropdown"))?.fields[0].options.length).toBeGreaterThan(0);
    expect(paletteItemFor(paletteId("client-details"))?.fields.length).toBe(4);
  });
  it("only recognises palette ids", () => {
    expect(paletteItemFor("palette:nope")).toBeNull();
    expect(paletteItemFor("q1")).toBeNull();
    expect(paletteItemFor(7)).toBeNull();
    expect(paletteItemFor(null)).toBeNull();
  });
});

describe("moveItem", () => {
  it("moves and ignores out-of-range or no-op moves", () => {
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(moveItem([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
    const same = [1, 2];
    expect(moveItem(same, 1, 1)).toBe(same);
    expect(moveItem(same, 0, 5)).toBe(same);
  });
});

describe("resolveDrop", () => {
  const list = [f("a"), f("b"), f("c")];

  it("a card dropped on a question goes before it", () => {
    const r = resolveDrop(list, paletteId("number"), "b", 30, make);
    expect(r.kind).toBe("insert");
    if (r.kind === "insert") {
      expect(ids(r)).toEqual(["a", expect.stringMatching(/^new/), "b", "c"]);
      expect(r.fields[1].field_type).toBe("number");
    }
  });
  it("a card dropped on the canvas goes at the end, including into an empty form", () => {
    const r = resolveDrop(list, paletteId("date"), CANVAS_ID, 30, make);
    expect(r.kind === "insert" && r.fields[3].field_type).toBe("date");
    const empty = resolveDrop<F>([], paletteId("short-text"), CANVAS_ID, 30, make);
    expect(empty.kind === "insert" && empty.fields).toHaveLength(1);
  });
  it("the preset adds several fields, cut to the room left", () => {
    const r = resolveDrop(list, paletteId("client-details"), "a", 5, make);
    expect(r).toMatchObject({ kind: "insert", added: 2, truncated: true });
    if (r.kind === "insert") { expect(r.fields).toHaveLength(5); expect(r.fields[2].id).toBe("a"); }
  });
  it("a full form accepts no new cards", () => {
    expect(resolveDrop(list, paletteId("number"), CANVAS_ID, 3, make)).toEqual({ kind: "none" });
  });
  it("dropping nowhere or on an unknown target does nothing", () => {
    expect(resolveDrop(list, paletteId("number"), null, 30, make).kind).toBe("none");
    expect(resolveDrop(list, paletteId("number"), "zzz", 30, make).kind).toBe("none");
    expect(resolveDrop(list, "a", undefined, 30, make).kind).toBe("none");
  });
  it("questions reorder, and the canvas means last", () => {
    expect(ids(resolveDrop(list, "a", "c", 30, make) as { fields: F[] })).toEqual(["b", "c", "a"]);
    expect(ids(resolveDrop(list, "c", "a", 30, make) as { fields: F[] })).toEqual(["c", "a", "b"]);
    expect(ids(resolveDrop(list, "a", CANVAS_ID, 30, make) as { fields: F[] })).toEqual(["b", "c", "a"]);
    expect(resolveDrop(list, "b", "b", 30, make).kind).toBe("none");
    expect(resolveDrop(list, "ghost", "a", 30, make).kind).toBe("none");
  });
  it("reordering works even when the form is full", () => {
    expect(resolveDrop(list, "a", "b", 3, make).kind).toBe("reorder");
  });
});
