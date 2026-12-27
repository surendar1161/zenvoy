"use client";

/**
 * Editor panel where the freelancer defines the client form on a proposal or
 * contract (PRD 11). Pro, Business and trial users only; the fields are frozen
 * once the document is signed or accepted (also enforced by the database trigger
 * in supabase/update-34-form-fields.sql). Rules live in lib/form-fields.ts.
 */
import { useEffect, useState } from "react";
import { Alert, Button, Card, Space, Tag, Typography, message } from "antd";
import { FormOutlined } from "@ant-design/icons";
import { createClient } from "@/lib/supabase/client";
import { hasProAccess } from "@/lib/trial";
import { MAX_FORM_FIELDS, isMissingColumnError, parseFormFields, sanitizeFormFields } from "@/lib/form-fields";
import FieldListEditor, { draftsToInputs, toDraft, type FieldDraft } from "@/components/FieldListEditor";

const { Text } = Typography;

interface Props {
  documentId: string;
  documentType: "proposal" | "contract";
  /** True once the document is signed or accepted. */
  locked: boolean;
}

export default function FormFieldsEditor({ documentId, documentType, locked }: Props) {
  const table = documentType === "contract" ? "contracts" : "proposals";
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [canUse, setCanUse] = useState(false);
  const [fields, setFields] = useState<FieldDraft[]>([]);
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

  function change(next: FieldDraft[]) {
    setFields(next);
    setDirty(true);
  }

  async function save() {
    const res = sanitizeFormFields(draftsToInputs(fields));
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
          <FieldListEditor fields={fields} onChange={change} disabled={disabled} max={MAX_FORM_FIELDS} />
          {!disabled && (
            <Button type="primary" onClick={save} loading={saving} disabled={!dirty} style={{ alignSelf: "flex-start" }}>Save form</Button>
          )}
        </Space>
      )}
    </Card>
  );
}
