/**
 * Drag-and-drop rules for the form builder (field-type sidebar + sortable question
 * list). Pure functions with no React or dnd-kit imports, so they can be unit tested;
 * components/FormBuilder.tsx and components/FieldListEditor.tsx wire them to dnd-kit.
 *
 * Ids: question rows use the field id; sidebar cards use "palette:<key>"; the empty
 * drop area under the list uses CANVAS_ID.
 */
import { CLIENT_DETAILS_PRESET, type FieldType, type FormFieldDefinition } from "./form-fields";

export const PALETTE_PREFIX = "palette:";
export const CANVAS_ID = "form-canvas";

export interface PaletteItem {
  key: string;
  label: string;
  hint: string;
  /** Fields this card adds (the preset adds several). */
  fields: Omit<FormFieldDefinition, "id">[];
}

const one = (name: string, field_type: FieldType, extra: Partial<FormFieldDefinition> = {}): Omit<FormFieldDefinition, "id">[] =>
  [{ name, field_type, options: [], required: false, ...extra }];

export const PALETTE_ITEMS: PaletteItem[] = [
  { key: "short-text", label: "Short text", hint: "One line, e.g. a name", fields: one("Short answer", "text") },
  { key: "long-text", label: "Long text", hint: "Several lines, e.g. goals", fields: one("Long answer", "text", { multiline: true }) },
  { key: "number", label: "Number", hint: "Budget, team size", fields: one("Number", "number") },
  { key: "date", label: "Date", hint: "Start date, deadline", fields: one("Date", "date") },
  { key: "dropdown", label: "Dropdown", hint: "Pick one of a list", fields: one("Choose one", "select", { options: ["Option 1", "Option 2"] }) },
  { key: "checkbox", label: "Checkbox", hint: "Yes or no", fields: one("I agree", "checkbox") },
  { key: "client-details", label: "Client details set", hint: "Legal name, address, tax ID, start date", fields: CLIENT_DETAILS_PRESET },
];

export function paletteId(key: string): string {
  return `${PALETTE_PREFIX}${key}`;
}

export function paletteItemFor(id: string | number | null | undefined): PaletteItem | null {
  if (typeof id !== "string" || !id.startsWith(PALETTE_PREFIX)) return null;
  return PALETTE_ITEMS.find(p => p.key === id.slice(PALETTE_PREFIX.length)) ?? null;
}

/** Move one item; returns the same array when nothing changes. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export type DropResult<T> =
  | { kind: "none" }
  | { kind: "reorder"; fields: T[] }
  | { kind: "insert"; fields: T[]; added: number; truncated: boolean };

/**
 * What a finished drag does. A sidebar card dropped on a question inserts before
 * it; dropped on the canvas (or the list end) appends. A question dropped on
 * another question takes its place. New fields beyond `max` are left out.
 */
export function resolveDrop<T extends { id: string }>(
  fields: T[],
  activeId: string | number,
  overId: string | number | null | undefined,
  max: number,
  makeField: (template: Omit<FormFieldDefinition, "id">) => T,
): DropResult<T> {
  if (overId == null) return { kind: "none" };
  const item = paletteItemFor(activeId);
  if (item) {
    const room = Math.max(0, max - fields.length);
    if (room === 0) return { kind: "none" };
    const overIndex = fields.findIndex(f => f.id === overId);
    if (overIndex < 0 && overId !== CANVAS_ID) return { kind: "none" };
    const at = overIndex < 0 ? fields.length : overIndex;
    const added = item.fields.slice(0, room).map(makeField);
    const next = [...fields.slice(0, at), ...added, ...fields.slice(at)];
    return { kind: "insert", fields: next, added: added.length, truncated: added.length < item.fields.length };
  }
  const from = fields.findIndex(f => f.id === activeId);
  const to = overId === CANVAS_ID ? fields.length - 1 : fields.findIndex(f => f.id === overId);
  if (from < 0 || to < 0 || from === to) return { kind: "none" };
  return { kind: "reorder", fields: moveItem(fields, from, to) };
}
