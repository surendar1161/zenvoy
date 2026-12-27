"use client";

/**
 * The client-facing "Your details" form on a proposal or contract (PRD 11), and the
 * read-only list of answers shown once the document is signed. Validation rules
 * live in lib/form-fields.ts; the sign/accept API checks them again on the server.
 */
import { Checkbox, Input, Select, Typography } from "antd";
import { MAX_TEXT_LENGTH, answerRows, type FormFieldDefinition } from "@/lib/form-fields";

const { Text } = Typography;

interface FormProps {
  fields: FormFieldDefinition[];
  values: Record<string, unknown>;
  onChange: (fieldId: string, value: unknown) => void;
  /** Field id -> message. Shown only for fields the client has touched or after a submit attempt. */
  errors: Record<string, string>;
  showErrors: boolean;
  disabled?: boolean;
}

export function ClientFormFields({ fields, values, onChange, errors, showErrors, disabled }: FormProps) {
  if (fields.length === 0) return null;
  return (
    <div data-testid="client-form-fields" style={{ textAlign: "left", display: "grid", gap: 14 }}>
      {fields.map(f => {
        const inputId = `cff-${f.id}`;
        const err = showErrors ? errors[f.id] : undefined;
        const value = values[f.id];
        const status = err ? "error" : undefined;
        return (
          <div key={f.id}>
            {f.field_type !== "checkbox" && (
              <label htmlFor={inputId} style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
                {f.name}{f.required ? <span aria-hidden style={{ color: "#ef4444" }}> *</span> : <Text type="secondary" style={{ fontSize: 12 }}> (optional)</Text>}
              </label>
            )}
            {f.field_type === "text" && f.multiline && (
              <Input.TextArea id={inputId} value={(value as string) ?? ""} maxLength={MAX_TEXT_LENGTH}
                autoSize={{ minRows: 3, maxRows: 8 }} disabled={disabled} status={status}
                aria-required={f.required} aria-invalid={!!err}
                onChange={e => onChange(f.id, e.target.value)} style={{ borderRadius: 10 }} />
            )}
            {f.field_type === "text" && !f.multiline && (
              <Input id={inputId} size="large" value={(value as string) ?? ""} maxLength={MAX_TEXT_LENGTH}
                disabled={disabled} status={status} aria-required={f.required} aria-invalid={!!err}
                onChange={e => onChange(f.id, e.target.value)} style={{ borderRadius: 10 }} />
            )}
            {f.field_type === "number" && (
              <Input id={inputId} size="large" type="number" inputMode="decimal" value={(value as string | number | undefined) ?? ""}
                disabled={disabled} status={status} aria-required={f.required} aria-invalid={!!err}
                onChange={e => onChange(f.id, e.target.value)} style={{ borderRadius: 10 }} />
            )}
            {f.field_type === "date" && (
              <Input id={inputId} size="large" type="date" value={(value as string) ?? ""}
                disabled={disabled} status={status} aria-required={f.required} aria-invalid={!!err}
                onChange={e => onChange(f.id, e.target.value)} style={{ borderRadius: 10 }} />
            )}
            {f.field_type === "select" && (
              <Select id={inputId} size="large" style={{ width: "100%" }} value={(value as string) || undefined}
                placeholder="Choose one" disabled={disabled} status={status} aria-required={f.required}
                options={f.options.map(o => ({ value: o, label: o }))}
                onChange={v => onChange(f.id, v)} allowClear={!f.required} />
            )}
            {f.field_type === "checkbox" && (
              <Checkbox id={inputId} checked={value === true} disabled={disabled}
                onChange={e => onChange(f.id, e.target.checked)}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{f.name}</span>
              </Checkbox>
            )}
            {f.help && <Text type="secondary" style={{ display: "block", fontSize: 12, marginTop: 4 }}>{f.help}</Text>}
            {err && <Text type="danger" role="alert" style={{ display: "block", fontSize: 12, marginTop: 4 }}>{err}</Text>}
          </div>
        );
      })}
    </div>
  );
}

interface AnswersProps {
  fields: unknown;
  answers: unknown;
  title?: string;
}

/** Read-only answers, e.g. on a signed proposal or contract. Renders nothing without fields. */
export function FormAnswersView({ fields, answers, title = "Client details" }: AnswersProps) {
  const rows = answerRows(fields, answers);
  if (rows.length === 0) return null;
  return (
    <div data-testid="form-answers" style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: "16px 20px", background: "#fff", textAlign: "left" }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10, color: "#0f172a" }}>{title}</div>
      <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "minmax(140px, 40%) 1fr", rowGap: 8, columnGap: 16 }}>
        {rows.map((r, i) => (
          <div key={i} style={{ display: "contents" }}>
            <dt style={{ fontSize: 13, color: "#64748b" }}>{r.label}</dt>
            <dd style={{ fontSize: 13, color: "#0f172a", margin: 0, wordBreak: "break-word", whiteSpace: "pre-wrap" }}>{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
