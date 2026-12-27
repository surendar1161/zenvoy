"use client";

/**
 * The list of form fields with label, type, choices, Required and Multi-line, plus
 * "Add field" and the "Client details" preset. Shared by document forms (PRD 11,
 * FormFieldsEditor) and standalone forms (PRD 38, FormBuilder) so both follow the
 * same rules (lib/form-fields.ts). It only edits drafts; the caller saves them.
 *
 * Rows reorder by dragging the handle (dnd-kit; keyboard: focus the handle, Space,
 * arrows, Space) or with the up/down buttons. On its own it provides its own
 * drag context; inside FormBuilder it joins the builder's context so sidebar
 * cards can be dropped between rows (withDndContext=false).
 */
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, pointerWithin, rectIntersection, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useId } from "react";
import { Button, Input, Select, Space, Switch, Typography } from "antd";
import { DeleteOutlined, HolderOutlined, PlusOutlined } from "@ant-design/icons";
import { CLIENT_DETAILS_PRESET, FIELD_TYPES, type FormFieldDefinition } from "@/lib/form-fields";
import { CANVAS_ID, resolveDrop } from "@/lib/form-builder";

const { Text } = Typography;

export type FieldDraft = FormFieldDefinition & { optionsText?: string };

export function newFieldId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function toDraft(f: FormFieldDefinition): FieldDraft {
  return { ...f, optionsText: f.options.join(", ") };
}

/** Drafts as inputs for sanitizeFormFields (choices typed as "A, B, C"). */
export function draftsToInputs(drafts: FieldDraft[]) {
  return drafts.map(f => ({
    id: f.id, name: f.name, field_type: f.field_type, required: f.required, help: f.help, multiline: f.multiline,
    options: f.field_type === "select" ? (f.optionsText ?? "").split(",") : [],
  }));
}

/**
 * Drop target: whatever is under the pointer, else whatever the dragged item
 * overlaps, else nothing, so letting go away from the form does nothing.
 * (closestCenter alone always picks the nearest target, however far.) Keyboard
 * drags have no pointer, so they use closestCenter over the keyboard position.
 */
export const fieldCollision: CollisionDetection = (args) => {
  if (!args.pointerCoordinates) return closestCenter(args);
  const under = pointerWithin(args);
  return under.length ? under : rectIntersection(args);
};

/** Drag sensors shared by the list and the builder: a 5 px move starts a drag, so clicks still work. */
export function useFieldSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
}

interface Props {
  fields: FieldDraft[];
  onChange: (next: FieldDraft[]) => void;
  disabled?: boolean;
  max: number;
  /** Show the one-click "Client details" preset while the list is empty. */
  showPreset?: boolean;
  /** Extra controls under a field, e.g. the mapping picker on standalone forms. */
  renderExtra?: (field: FieldDraft, index: number) => React.ReactNode;
  /** False when a parent (FormBuilder) already provides the DndContext. */
  withDndContext?: boolean;
  /** While a sidebar card is dragged: show the drop line before this row, or at the end. */
  dropBeforeId?: string | null;
  dropAtEnd?: boolean;
  /** Text shown in the drop area under the list (FormBuilder). */
  dropHint?: string;
}

interface RowProps {
  field: FieldDraft;
  index: number;
  count: number;
  disabled?: boolean;
  showDropLine: boolean;
  update: (id: string, patch: Partial<FieldDraft>) => void;
  move: (index: number, delta: number) => void;
  remove: (id: string) => void;
  extra?: React.ReactNode;
}

function DropLine() {
  return <div data-testid="drop-line" aria-hidden style={{ height: 3, borderRadius: 2, background: "#0ea5e9", margin: "2px 0 8px" }} />;
}

function SortableRow({ field: f, index: i, count, disabled, showDropLine, update, move, remove, extra }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: f.id, disabled });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform), transition,
    opacity: isDragging ? 0.4 : 1, position: "relative",
    paddingBottom: 10, borderBottom: "1px solid #f1f5f9",
  };
  return (
    <div ref={setNodeRef} style={style} data-testid="field-row" data-field-id={f.id}>
      {showDropLine && <DropLine />}
      {/* Flex-wrap keeps rows aligned when they fit (fixed widths, the label flexes the same in every row)
          and wraps the controls onto a second line on narrow screens instead of overflowing. */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-start" }}>
        <Button type="text" size="small" icon={<HolderOutlined />} disabled={disabled}
          ref={setActivatorNodeRef} {...attributes} {...listeners}
          style={{ cursor: disabled ? "default" : "grab", marginTop: 4, touchAction: "none", flex: "0 0 24px" }}
          aria-label={`Drag to reorder field ${i + 1}`} />
        <div style={{ flex: "1 1 200px", minWidth: 0 }}>
          <Input placeholder={`Field ${i + 1} label`} value={f.name} maxLength={60} disabled={disabled}
            onChange={e => update(f.id, { name: e.target.value })} aria-label={`Field ${i + 1} label`} />
          {f.field_type === "select" && (
            <Input style={{ marginTop: 6 }} placeholder="Choices, separated by commas" value={f.optionsText ?? ""}
              disabled={disabled} onChange={e => update(f.id, { optionsText: e.target.value })} aria-label={`Field ${i + 1} choices`} />
          )}
        </div>
        <Select value={f.field_type} disabled={disabled} aria-label={`Field ${i + 1} type`} style={{ flex: "0 0 150px", width: 150 }}
          options={FIELD_TYPES.map(t => ({ value: t.value, label: t.label }))}
          onChange={v => update(f.id, { field_type: v, required: v === "checkbox" ? false : f.required, multiline: v === "text" ? f.multiline : false })} />
        <Space size={4} style={{ paddingTop: 5, flex: "0 0 200px" }} wrap>
          <Switch size="small" checked={f.required} disabled={disabled || f.field_type === "checkbox"}
            onChange={v => update(f.id, { required: v })} aria-label={`Field ${i + 1} required`} />
          <Text style={{ fontSize: 12 }}>Required</Text>
          {f.field_type === "text" && (
            <>
              <Switch size="small" checked={!!f.multiline} disabled={disabled}
                onChange={v => update(f.id, { multiline: v })} aria-label={`Field ${i + 1} multi-line`} />
              <Text style={{ fontSize: 12 }}>Multi-line</Text>
            </>
          )}
        </Space>
        <Space size={0} style={{ flex: "0 0 auto", marginLeft: "auto" }}>
          <Button type="text" size="small" disabled={disabled || i === 0} onClick={() => move(i, -1)} aria-label={`Move field ${i + 1} up`}>↑</Button>
          <Button type="text" size="small" disabled={disabled || i === count - 1} onClick={() => move(i, 1)} aria-label={`Move field ${i + 1} down`}>↓</Button>
          <Button type="text" danger icon={<DeleteOutlined />} disabled={disabled} onClick={() => remove(f.id)} aria-label={`Remove field ${i + 1}`} />
        </Space>
      </div>
      {extra}
    </div>
  );
}

/** Drop area under the list; sidebar cards dropped here are added at the end. */
function CanvasDropZone({ hint, active, disabled }: { hint?: string; active: boolean; disabled?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: CANVAS_ID, disabled });
  if (!hint) return <div ref={setNodeRef} style={{ minHeight: 8 }} />;
  return (
    <div ref={setNodeRef} data-testid="canvas-drop-zone"
      style={{
        border: `2px dashed ${isOver || active ? "#0ea5e9" : "#cbd5e1"}`, background: isOver ? "#f0f9ff" : "transparent",
        borderRadius: 10, padding: "14px 12px", textAlign: "center", color: "#64748b", fontSize: 13,
      }}>
      {hint}
    </div>
  );
}

function FieldList(props: Props) {
  const { fields, onChange, disabled, max, showPreset = true, renderExtra, dropBeforeId, dropAtEnd, dropHint } = props;
  function update(id: string, patch: Partial<FieldDraft>) {
    onChange(fields.map(f => (f.id === id ? { ...f, ...patch } : f)));
  }
  function add() {
    if (fields.length >= max) return;
    onChange([...fields, toDraft({ id: newFieldId(), name: "", field_type: "text", options: [], required: false })]);
  }
  function addPreset() {
    const room = max - fields.length;
    onChange([...fields, ...CLIENT_DETAILS_PRESET.slice(0, room).map(p => toDraft({ ...p, id: newFieldId() }))]);
  }
  function remove(id: string) {
    onChange(fields.filter(f => f.id !== id));
  }
  function move(index: number, delta: number) {
    const to = index + delta;
    if (to < 0 || to >= fields.length) return;
    const next = [...fields];
    [next[index], next[to]] = [next[to], next[index]];
    onChange(next);
  }

  return (
    <Space orientation="vertical" style={{ width: "100%" }} size={12} data-testid="field-list-editor">
      <SortableContext items={fields.map(f => f.id)} strategy={verticalListSortingStrategy}>
        {fields.map((f, i) => (
          <SortableRow key={f.id} field={f} index={i} count={fields.length} disabled={disabled}
            showDropLine={dropBeforeId === f.id} update={update} move={move} remove={remove} extra={renderExtra?.(f, i)} />
        ))}
      </SortableContext>
      {dropAtEnd && fields.length > 0 && <DropLine />}
      <CanvasDropZone hint={disabled ? undefined : dropHint} active={!!dropAtEnd} disabled={disabled} />
      {!disabled && (
        <Space wrap>
          <Button icon={<PlusOutlined />} onClick={add} disabled={fields.length >= max}>Add field</Button>
          {showPreset && fields.length === 0 && <Button onClick={addPreset}>Use &quot;Client details&quot; preset</Button>}
        </Space>
      )}
    </Space>
  );
}

export default function FieldListEditor(props: Props) {
  const sensors = useFieldSensors();
  // A stable id keeps dnd-kit's aria ids the same on the server and in the browser (no hydration mismatch).
  const dndId = useId();
  if (props.withDndContext === false) return <FieldList {...props} />;
  function onDragEnd(e: DragEndEvent) {
    const r = resolveDrop(props.fields, e.active.id, e.over?.id, props.max, t => toDraft({ ...t, id: newFieldId() }));
    if (r.kind !== "none") props.onChange(r.fields);
  }
  return (
    <DndContext id={dndId} sensors={sensors} collisionDetection={fieldCollision} onDragEnd={onDragEnd}>
      <FieldList {...props} />
    </DndContext>
  );
}
