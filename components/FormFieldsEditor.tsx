"use client";

/**
 * Editor panel where the freelancer defines the client form on a proposal or
 * contract (PRD 11). Pro, Business and trial users only; the fields are frozen
 * once the document is signed or accepted (also enforced by the database trigger
 * in supabase/update-34-form-fields.sql). Rules live in lib/form-fields.ts.
 */
import { useEffect, useState } from "react";
import { Alert, Button, Card, Input, Select, Space, Switch, Tag, Typography, message } from "antd";
import { DeleteOutlined, FormOutlined, PlusOutlined } from "@ant-design/icons";
import { createClient } from "@/lib/supabase/client";
import { hasProAccess } from "@/lib/trial";
import {
  CLIENT_DETAILS_PRESET, FIELD_TYPES, MAX_FORM_FIELDS, isMissingColumnError,
  parseFormFields, sanitizeFormFields, type FormFieldDefinition,
} from "@/lib/form-fields";

const { Text } = Typography;

interface Props {
  documentId: string;
  documentType: "proposal" | "contract";
  /** True once the document is signed or accepted. */
  locked: boolean;
}

type Draft = FormFieldDefinition & { optionsText?: string };

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function toDraft(f: FormFieldDefinition): Draft {
  return { ...f, optionsText: f.options.join(", ") };
}

export default function FormFieldsEditor({ documentId, documentType, locked }: Props) {
  const table = documentType === "contract" ? "contracts" : "proposals";
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [canUse, setCanUse] = useState(false);
  const [fields, setFields] = useState<Draft[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [msgApi, ctx] = message.useMessage();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const [docRes, subRes, profileRes] = await Promise.all([
        supabase.from(table).select("form_fields").eq("id", documentId).maybeSingle(),
        supabase.from("subscriptions").select("plan").maybeSingle(),
        user ? supabase.from("profiles").select("trial_ends_at").eq("id", user.id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (cancelled) return;
      if (docRes.error && isMissingColumnError(docRes.error)) {
        setUnavailable(true);
      } else {
        const parsed = parseFormFields(docRes.data?.form_fields);
        setFields(parsed.map(toDraft));
        if (parsed.length > 0) setOpen(true);
      }
      setCanUse(hasProAccess(subRes.data?.plan ?? "free", profileRes.data?.trial_ends_at ?? null));
      setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [documentId, table]);

  function update(id: string, patch: Partial<Draft>) {
    setFields(prev => prev.map(f => (f.id === id ? { ...f, ...patch } : f)));
    setDirty(true);
  }

  function add(def?: Omit<FormFieldDefinition, "id">) {
    if (fields.length >= MAX_FORM_FIELDS) return;
    const base = def ?? { name: "", field_type: "text" as const, options: [], required: false };
    setFields(prev => [...prev, toDraft({ ...base, id: newId() })]);
    setDirty(true);
    setOpen(true);
  }

  function addPreset() {
    const room = MAX_FORM_FIELDS - fields.length;
    const items = CLIENT_DETAILS_PRESET.slice(0, room).map(p => toDraft({ ...p, id: newId() }));
    setFields(prev => [...prev, ...items]);
    setDirty(true);
    setOpen(true);
  }

  function remove(id: string) {
    setFields(prev => prev.filter(f => f.id !== id));
    setDirty(true);
  }

  async function save() {
    const inputs = fields.map(f => ({
      id: f.id, name: f.name, field_type: f.field_type, required: f.required, help: f.help,
      options: f.field_type === "select" ? (f.optionsText ?? "").split(",") : [],
    }));
    const res = sanitizeFormFields(inputs);
    if (!res.ok) { msgApi.error(res.error); return; }
    setSaving(true);
    const { error } = await createClient().from(table).update({ form_fields: res.value }).eq("id", documentId);
    setSaving(false);
    if (error) {
      msgApi.error(error.message.includes("form_fields_locked")
        ? "This document is already signed, so its form can't change."
        : `Could not save the form: ${error.message}`);
      return;
    }
    setFields(res.value.map(toDraft));
    setDirty(false);
    msgApi.success(res.value.length ? "Client form saved" : "Client form removed");
  }

  if (loading || unavailable) return null;

  const disabled = locked || !canUse;

  return (
    <Card size="small" style={{ margin: "16px 16px 0" }} data-testid="form-fields-editor"
      title={<Space><FormOutlined /> Client form <Tag>{fields.length}</Tag>{!canUse && <Tag color="gold">Pro</Tag>}</Space>}
      extra={<Button type="link" size="small" onClick={() => setOpen(o => !o)}>{open ? "Hide" : "Show"}</Button>}>
      {ctx}
      {!open ? (
        <Text type="secondary" style={{ fontSize: 13 }}>
          Ask the client for details (legal name, address, tax ID, start date) before they sign.
        </Text>
      ) : (
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          {locked && <Alert type="info" showIcon message="Signed documents keep the form and answers they were signed with." />}
          {!canUse && !locked && (
            <Alert type="warning" showIcon message="Client forms are part of Pro and Business."
              action={<Button size="small" href="/subscription">Upgrade</Button>} />
          )}
          {fields.length === 0 && !disabled && (
            <Text type="secondary" style={{ fontSize: 13 }}>No fields yet. The client sees a "Your details" form above the signature.</Text>
          )}
          {fields.map((f, i) => (
            <div key={f.id} style={{ display: "grid", gridTemplateColumns: "minmax(160px, 2fr) 150px auto auto", gap: 8, alignItems: "start" }}>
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
                onChange={v => update(f.id, { field_type: v, required: v === "checkbox" ? false : f.required })} />
              <Space size={4} style={{ paddingTop: 5 }}>
                <Switch size="small" checked={f.required} disabled={disabled || f.field_type === "checkbox"}
                  onChange={v => update(f.id, { required: v })} aria-label={`Field ${i + 1} required`} />
                <Text style={{ fontSize: 12 }}>Required</Text>
              </Space>
              <Button type="text" danger icon={<DeleteOutlined />} disabled={disabled} onClick={() => remove(f.id)} aria-label={`Remove field ${i + 1}`} />
            </div>
          ))}
          {!disabled && (
            <Space wrap>
              <Button icon={<PlusOutlined />} onClick={() => add()} disabled={fields.length >= MAX_FORM_FIELDS}>Add field</Button>
              {fields.length === 0 && <Button onClick={addPreset}>Use "Client details" preset</Button>}
              <Button type="primary" onClick={save} loading={saving} disabled={!dirty}>Save form</Button>
            </Space>
          )}
        </Space>
      )}
    </Card>
  );
}
