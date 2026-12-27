"use client";

/**
 * Public form page (PRD 38): anyone with the link can fill it in, no account needed.
 * Loads through /api/forms/public and submits to /api/forms/submit; both check
 * everything again on the server. The respondent sees only their own answers.
 */
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Button, Input, Result, Spin, Typography } from "antd";
import { ClientFormFields, FormAnswersView } from "@/components/ClientFormFields";
import { validateFormAnswers, type FormFieldDefinition } from "@/lib/form-fields";
import { checkContact } from "@/lib/forms";

const { Title, Paragraph, Text } = Typography;

interface PublicForm {
  title: string;
  description: string | null;
  fields: FormFieldDefinition[];
  status: "open" | "closed";
  askContact: boolean;
  thankYouMessage: string | null;
  brand: { primaryColor?: string; companyName?: string; logoUrl?: string } | null;
  showBranding: boolean;
}

export default function PublicFormPage() {
  const { token } = useParams<{ token: string }>();
  const [form, setForm] = useState<PublicForm | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ thankYou: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/forms/public?token=${encodeURIComponent(token)}`)
      .then(async r => {
        const data = await r.json().catch(() => ({}));
        if (cancelled) return;
        if (!r.ok) setLoadError(data.error ?? "This form could not be loaded.");
        else setForm(data.form as PublicForm);
      })
      .catch(() => { if (!cancelled) setLoadError("This form could not be loaded. Check your connection."); });
    return () => { cancelled = true; };
  }, [token]);

  const errors = useMemo(() => {
    if (!form) return {};
    const contact = checkContact(form.askContact, name, email);
    return { ...(contact.ok ? {} : contact.errors), ...validateFormAnswers(form.fields, answers), ...serverErrors };
  }, [form, name, email, answers, serverErrors]);

  function setAnswer(id: string, value: unknown) {
    setAnswers(prev => ({ ...prev, [id]: value }));
    setServerErrors(prev => { const next = { ...prev }; delete next[id]; return next; });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSubmitError(null);
    const contact = checkContact(form.askContact, name, email);
    if (!contact.ok || Object.keys(validateFormAnswers(form.fields, answers)).length) {
      setShowErrors(true);
      setSubmitError("Please fill in the required fields.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/forms/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, answers, name, email, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.fieldErrors) { setServerErrors(data.fieldErrors); setShowErrors(true); }
        setSubmitError(data.error ?? "Could not send your response. Please try again.");
        return;
      }
      setDone({ thankYou: data.thankYouMessage ?? null });
    } catch {
      setSubmitError("Could not send your response. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const primary = form?.brand?.primaryColor ?? "#0ea5e9";

  if (loadError) {
    return <div className="flex min-h-screen items-center justify-center bg-canvas p-6"><Result status="404" title="Form not available" subTitle={loadError} /></div>;
  }
  if (!form) {
    return <div className="flex min-h-screen items-center justify-center bg-canvas"><Spin size="large" /></div>;
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", padding: "40px 16px" }}>
      <div style={{ maxWidth: 640, margin: "0 auto", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden" }}>
        <div style={{ height: 6, background: primary }} />
        <div style={{ padding: "28px 28px 24px" }}>
          {(form.brand?.logoUrl || form.brand?.companyName) && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {form.brand?.logoUrl && <img src={form.brand.logoUrl} alt="" style={{ height: 32, width: "auto" }} />}
              {form.brand?.companyName && <Text strong>{form.brand.companyName}</Text>}
            </div>
          )}
          <Title level={3} style={{ marginTop: 0 }}>{form.title}</Title>
          {form.description && <Paragraph type="secondary" style={{ whiteSpace: "pre-wrap" }}>{form.description}</Paragraph>}

          {done ? (
            <div data-testid="form-done">
              <Result status="success" title="Thank you!" subTitle={done.thankYou ?? "Your response has been sent."} style={{ padding: "16px 0" }} />
              {form.fields.length > 0 && <FormAnswersView fields={form.fields} answers={answers} title="Your answers" />}
            </div>
          ) : form.status === "closed" ? (
            <Result status="info" title="This form is closed" subTitle="It no longer accepts responses." />
          ) : (
            <form onSubmit={submit} noValidate>
              {form.askContact && (
                <div style={{ display: "grid", gap: 14, marginBottom: 14 }}>
                  <div>
                    <label htmlFor="cff-_name" style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>Your name <span aria-hidden style={{ color: "#ef4444" }}>*</span></label>
                    <Input id="cff-_name" size="large" value={name} maxLength={120} onChange={e => setName(e.target.value)}
                      status={showErrors && errors._name ? "error" : undefined} autoComplete="name" style={{ borderRadius: 10 }} />
                    {showErrors && errors._name && <Text type="danger" role="alert" style={{ fontSize: 12 }}>{errors._name}</Text>}
                  </div>
                  <div>
                    <label htmlFor="cff-_email" style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>Your email <span aria-hidden style={{ color: "#ef4444" }}>*</span></label>
                    <Input id="cff-_email" size="large" type="email" value={email} maxLength={254} onChange={e => setEmail(e.target.value)}
                      status={showErrors && errors._email ? "error" : undefined} autoComplete="email" style={{ borderRadius: 10 }} />
                    {showErrors && errors._email && <Text type="danger" role="alert" style={{ fontSize: 12 }}>{errors._email}</Text>}
                  </div>
                </div>
              )}
              <ClientFormFields fields={form.fields} values={answers} onChange={setAnswer}
                errors={errors} showErrors={showErrors} disabled={submitting} />
              {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
              <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                <label htmlFor="cff-website">Website</label>
                <input id="cff-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} />
              </div>
              {submitError && <Text type="danger" role="alert" style={{ display: "block", marginTop: 16 }}>{submitError}</Text>}
              <Button htmlType="submit" type="primary" size="large" loading={submitting} block
                style={{ marginTop: 20, height: 48, borderRadius: 12, fontWeight: 700, background: primary, borderColor: primary }}>
                Submit
              </Button>
            </form>
          )}
        </div>
      </div>
      {form.showBranding && (
        <p style={{ textAlign: "center", marginTop: 16, fontSize: 12, color: "#94a3b8" }}>
          Made with <a href="https://www.signtoship.com/?utm_source=form&utm_medium=footer" target="_blank" rel="noopener" style={{ color: "#64748b", fontWeight: 600 }}>SignToShip</a>
        </p>
      )}
    </div>
  );
}
