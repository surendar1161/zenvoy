"use client";

/**
 * The list of form fields with label, type, choices, Required and Multi-line, plus
 * "Add field" and the "Client details" preset. Shared by document forms (PRD 11,
 * FormFieldsEditor) and standalone forms (PRD 38, /forms/[id]) so both follow the
 * same rules (lib/form-fields.ts). It only edits drafts; the caller saves them.
 */
import { Button, Input, Select, Space, Switch, Typography } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { CLIENT_DETAILS_PRESET, FIELD_TYPES, type FormFieldDefinition } from "@/lib/form-fields";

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

interface Props {
  fields: FieldDraft[];
  onChange: (next: FieldDraft[]) => void;
  disabled?: boolean;
  max: number;
  /** Show the one-click "Client details" preset while the list is empty. */
  showPreset?: boolean;
  /** Extra controls under a field, e.g. the mapping picker on standalone forms. */
  renderExtra?: (field: FieldDraft, index: number) => React.ReactNode;
}

export default function FieldListEditor({ fields, onChange, disabled, max, showPreset = true, renderExtra }: Props) {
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
    <Space direction="vertical" style={{ width: "100%" }} size={12} data-testid="field-list-editor">
      {fields.map((f, i) => (
        <div key={f.id}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(160px, 2fr) 150px auto auto", gap: 8, alignItems: "start" }}>
            <div>
              <Input placeholder={`Field ${i + 1} label`} value={f.name} maxLength={60} disabled={disabled}
                onChange={e => update(f.id, { name: e.target.value })} aria-label={`Field ${i + 1} label`} />
              {f.field_type === "select" && (
                <Input style={{ marginTop: 6 }} placeholder="Choices, separated by commas" value={f.optionsText ?? ""}
                  disabled={disabled} onChange={e => update(f.id, { optionsText: e.target.value })} aria-label={`Field ${i + 1} choices`} />
              )}
            </div>
            <Select value={f.field_type} disabled={disabled} aria-label={`Field ${i + 1} type`}
              options={FIELD_TYPES.map(t => ({ value: t.value, label: t.label }))}
              onChange={v => update(f.id, { field_type: v, required: v === "checkbox" ? false : f.required, multiline: v === "text" ? f.multiline : false })} />
            <Space size={4} style={{ paddingTop: 5 }} wrap>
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
            <Space size={0}>
              <Button type="text" size="small" disabled={disabled || i === 0} onClick={() => move(i, -1)} aria-label={`Move field ${i + 1} up`}>↑</Button>
              <Button type="text" size="small" disabled={disabled || i === fields.length - 1} onClick={() => move(i, 1)} aria-label={`Move field ${i + 1} down`}>↓</Button>
              <Button type="text" danger icon={<DeleteOutlined />} disabled={disabled} onClick={() => remove(f.id)} aria-label={`Remove field ${i + 1}`} />
            </Space>
          </div>
          {renderExtra?.(f, i)}
        </div>
      ))}
      {!disabled && (
        <Space wrap>
          <Button icon={<PlusOutlined />} onClick={add} disabled={fields.length >= max}>Add field</Button>
          {showPreset && fields.length === 0 && <Button onClick={addPreset}>Use &quot;Client details&quot; preset</Button>}
        </Space>
      )}
    </Space>
  );
}
