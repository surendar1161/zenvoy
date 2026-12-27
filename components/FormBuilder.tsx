"use client";

/**
 * Form builder for standalone forms (PRD 38): the question list on the left and a
 * sidebar of field types on the right. Drag a field type into the list (it lands
 * where the blue line shows) or click it to add it at the end; drag a question's
 * handle to reorder. Keyboard: focus a card or a handle, Space to pick up, arrow
 * keys to move, Space to drop, Escape to cancel; the "+" button adds without
 * dragging. Drop rules live in lib/form-builder.ts.
 */
import { useId, useState } from "react";
import {
  DndContext, DragOverlay, useDraggable,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { Button, Typography } from "antd";
import {
  AlignLeftOutlined, CalendarOutlined, CheckSquareOutlined, DownSquareOutlined, FieldNumberOutlined,
  FontSizeOutlined, IdcardOutlined, PlusOutlined,
} from "@ant-design/icons";
import FieldListEditor, { fieldCollision, newFieldId, toDraft, useFieldSensors, type FieldDraft } from "@/components/FieldListEditor";
import type { FormFieldDefinition } from "@/lib/form-fields";
import { CANVAS_ID, PALETTE_ITEMS, paletteId, paletteItemFor, resolveDrop, type PaletteItem } from "@/lib/form-builder";

const { Text } = Typography;

const ICONS: Record<string, React.ReactNode> = {
  "short-text": <FontSizeOutlined />, "long-text": <AlignLeftOutlined />, number: <FieldNumberOutlined />,
  date: <CalendarOutlined />, dropdown: <DownSquareOutlined />, checkbox: <CheckSquareOutlined />,
  "client-details": <IdcardOutlined />,
};

interface Props {
  fields: FieldDraft[];
  onChange: (next: FieldDraft[]) => void;
  max: number;
  disabled?: boolean;
  renderExtra?: (field: FieldDraft, index: number) => React.ReactNode;
}

function CardBody({ item }: { item: PaletteItem }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
      <span style={{ fontSize: 16, color: "#0284c7" }}>{ICONS[item.key]}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>{item.label}</div>
        <div className="hidden lg:block" style={{ fontSize: 11, color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.hint}</div>
      </div>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6,
  border: "1px solid #e2e8f0", borderRadius: 10, padding: "8px 8px 8px 12px", background: "#fff",
};

function PaletteCard({ item, disabled, onAdd }: { item: PaletteItem; disabled: boolean; onAdd: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: paletteId(item.key), disabled });
  return (
    <div style={{ ...cardStyle, opacity: disabled ? 0.5 : isDragging ? 0.4 : 1 }} data-testid={`palette-${item.key}`}>
      <div ref={setNodeRef} {...attributes} {...listeners}
        onClick={() => { if (!disabled) onAdd(); }}
        aria-label={`Drag ${item.label} into the form`}
        style={{ flex: 1, minWidth: 0, cursor: disabled ? "not-allowed" : "grab", touchAction: "none" }}>
        <CardBody item={item} />
      </div>
      <Button type="text" size="small" icon={<PlusOutlined />} disabled={disabled} onClick={onAdd} aria-label={`Add ${item.label}`} />
    </div>
  );
}

export default function FormBuilder({ fields, onChange, max, disabled = false, renderExtra }: Props) {
  const sensors = useFieldSensors();
  const dndId = useId(); // stable aria ids between server and browser
  const [active, setActive] = useState<PaletteItem | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const full = fields.length >= max;

  function make(template: Omit<FormFieldDefinition, "id">) {
    return toDraft({ ...template, id: newFieldId() });
  }

  function addToEnd(item: PaletteItem) {
    // No guard needed for the click that follows a drop: dnd-kit swallows it.
    const r = resolveDrop(fields, paletteId(item.key), CANVAS_ID, max, make);
    if (r.kind !== "none") onChange(r.fields);
  }

  function onDragStart(e: DragStartEvent) {
    setActive(paletteItemFor(e.active.id));
  }
  function onDragOver(e: DragOverEvent) {
    setOverId(e.over ? String(e.over.id) : null);
  }
  function onDragEnd(e: DragEndEvent) {
    setActive(null);
    setOverId(null);
    const r = resolveDrop(fields, e.active.id, e.over?.id, max, make);
    if (r.kind !== "none") onChange(r.fields);
  }
  function onDragCancel() {
    setActive(null);
    setOverId(null);
  }

  const draggingCard = !!active;
  return (
    <DndContext id={dndId} sensors={sensors} collisionDetection={fieldCollision}
      onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={onDragCancel}
      accessibility={{
        announcements: {
          onDragStart: ({ active: a }) => `Picked up ${paletteItemFor(a.id)?.label ?? "question"}.`,
          onDragOver: ({ over }) => (over ? (over.id === CANVAS_ID ? "Over the end of the form." : "Over a question; it will be placed before it.") : "Not over the form."),
          onDragEnd: ({ over }) => (over ? "Dropped." : "Dropped outside the form; nothing changed."),
          onDragCancel: () => "Cancelled; nothing changed.",
        },
      }}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]" data-testid="form-builder">
        <div className="min-w-0">
          <FieldListEditor fields={fields} onChange={onChange} max={max} disabled={disabled} showPreset={false}
            renderExtra={renderExtra} withDndContext={false}
            dropBeforeId={draggingCard && overId && overId !== CANVAS_ID ? overId : null}
            dropAtEnd={draggingCard && overId === CANVAS_ID}
            dropHint={full ? `This form has the maximum of ${max} questions.` : "Drag a field type here, or click one to add it"} />
        </div>
        <aside className="order-first lg:order-none lg:sticky lg:top-4 lg:self-start" aria-label="Field types" data-testid="field-palette">
          <Text strong style={{ fontSize: 13 }}>Field types</Text>
          <Text type="secondary" style={{ display: "block", fontSize: 12, margin: "2px 0 10px" }}>Drag into the form, or tap to add.</Text>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {PALETTE_ITEMS.map(item => (
              <PaletteCard key={item.key} item={item} disabled={disabled || full} onAdd={() => addToEnd(item)} />
            ))}
          </div>
        </aside>
      </div>
      <DragOverlay dropAnimation={null}>
        {active ? <div style={{ ...cardStyle, width: 240, boxShadow: "0 8px 24px rgba(15,23,42,.15)", cursor: "grabbing" }}><CardBody item={active} /></div> : null}
      </DragOverlay>
    </DndContext>
  );
}
