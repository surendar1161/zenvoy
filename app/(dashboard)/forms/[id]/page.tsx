"use client";

/**
 * One form (PRD 38): Build (fields, settings, mapping, attach to a portal or
 * project), Share (link, open/close) and Responses (table, CSV, detail drawer with
 * "Draft a proposal"). Everything here runs under the owner's RLS session; the
 * public side lives in /f/[token] and /api/forms/*.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Alert, Button, Card, Drawer, Empty, Input, Popconfirm, Select, Space, Switch, Table, Tabs, Tag, Typography, message,
} from "antd";
import { ArrowLeftOutlined, CopyOutlined, DownloadOutlined, ExportOutlined, FileTextOutlined } from "@ant-design/icons";
import type { TableColumnsType } from "antd";
import { createClient } from "@/lib/supabase/client";
import { Page, PageHeader } from "@/components/app/ui";
import { draftsToInputs, toDraft, type FieldDraft } from "@/components/FieldListEditor";
import FormBuilder from "@/components/FormBuilder";
import { parseFormFields, sanitizeFormFields } from "@/lib/form-fields";
import type { CustomFieldDefinition } from "@/lib/custom-fields";
import {
  CLIENT_TARGETS, MAX_STANDALONE_FIELDS, buildProposalBrief, canMapToCustomField, formatAnswer, projectTarget,
  responseColumns, responseRows, responsesToCsv, sanitizeFormSettings, sanitizeMapping,
  type FieldMapping, type FormStatus, type ResponseLike,
} from "@/lib/forms";
import { parseFormAnswers } from "@/lib/form-fields";
import { FORM_RESPONSE_SLUG, saveHandoff } from "@/lib/preview-handoff";

const { Text, Paragraph } = Typography;

interface FormRecord {
  id: string; title: string; description: string | null; thank_you_message: string | null; token: string;
  status: FormStatus; ask_contact: boolean; create_client_on_submit: boolean; fields: unknown;
  field_mapping: unknown; portal_id: string | null; project_id: string | null;
}

interface ResponseRecord extends ResponseLike {
  id: string; source: string; client_id: string | null;
}

export default function FormDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const [msgApi, ctx] = message.useMessage();

  const [form, setForm] = useState<FormRecord | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [fields, setFields] = useState<FieldDraft[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thanks, setThanks] = useState("");
  const [askContact, setAskContact] = useState(true);
  const [createClient_, setCreateClient] = useState(true);
  const [mapping, setMapping] = useState<FieldMapping>({});
  const [portalId, setPortalId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [portals, setPortals] = useState<{ id: string; title: string | null; client_name: string | null }[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [projectDefs, setProjectDefs] = useState<CustomFieldDefinition[]>([]);
  const [responses, setResponses] = useState<ResponseRecord[]>([]);
  const [openResponse, setOpenResponse] = useState<ResponseRecord | null>(null);
  const [tab, setTab] = useState(search.get("tab") === "responses" ? "responses" : "build");

  const load = useCallback(async () => {
    const supabase = createClient();
    const [formRes, respRes, portalRes, projectRes, defsRes] = await Promise.all([
      supabase.from("forms").select("id, title, description, thank_you_message, token, status, ask_contact, create_client_on_submit, fields, field_mapping, portal_id, project_id").eq("id", id).maybeSingle(),
      supabase.from("form_responses").select("id, created_at, respondent_name, respondent_email, answers, fields_snapshot, source, client_id").eq("form_id", id).order("created_at", { ascending: false }).limit(500),
      supabase.from("client_portals").select("id, title, client_name").order("created_at", { ascending: false }),
      supabase.from("projects").select("id, name").order("created_at", { ascending: false }),
      supabase.from("custom_field_definitions").select("*").eq("entity", "project").order("position"),
    ]);
    if (!formRes.data) { setNotFound(true); return; }
    const f = formRes.data as FormRecord;
    setForm(f);
    setTitle(f.title);
    setDescription(f.description ?? "");
    setThanks(f.thank_you_message ?? "");
    setAskContact(f.ask_contact);
    setCreateClient(f.create_client_on_submit);
    setPortalId(f.portal_id);
    setProjectId(f.project_id);
    const parsed = parseFormFields(f.fields, MAX_STANDALONE_FIELDS);
    setFields(parsed.map(toDraft));
    const defs = (defsRes.data ?? []) as CustomFieldDefinition[];
    setProjectDefs(defs);
    setMapping(sanitizeMapping(f.field_mapping, parsed, defs));
    setResponses((respRes.data ?? []) as ResponseRecord[]);
    setPortals(portalRes.data ?? []);
    setProjects((projectRes.data ?? []) as { id: string; name: string }[]);
    setDirty(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const publicUrl = useMemo(() => {
    if (!form) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/f/${form.token}`;
  }, [form]);

  function touch<T>(setter: (v: T) => void) {
    return (v: T) => { setter(v); setDirty(true); };
  }

  async function save() {
    const settings = sanitizeFormSettings({ title, description, thank_you_message: thanks });
    if (!settings.ok) { msgApi.error(settings.error); return; }
    const clean = sanitizeFormFields(draftsToInputs(fields), MAX_STANDALONE_FIELDS);
    if (!clean.ok) { msgApi.error(clean.error); return; }
    const cleanMapping = sanitizeMapping(mapping, clean.value, projectId ? projectDefs : []);
    setSaving(true);
    const { error } = await createClient().from("forms").update({
      ...settings.value, fields: clean.value, ask_contact: askContact, create_client_on_submit: createClient_,
      field_mapping: cleanMapping, portal_id: portalId, project_id: projectId,
    }).eq("id", id);
    setSaving(false);
    if (error) { msgApi.error(`Could not save: ${error.message}`); return; }
    msgApi.success("Form saved");
    load();
  }

  async function setStatus(status: FormStatus) {
    const { error } = await createClient().from("forms").update({ status }).eq("id", id);
    if (error) { msgApi.error(error.message.includes("form_limit") ? "The Free plan includes 1 active form." : error.message); return; }
    load();
  }

  async function deleteResponse(r: ResponseRecord) {
    const { error } = await createClient().from("form_responses").delete().eq("id", r.id);
    if (error) { msgApi.error(error.message); return; }
    setOpenResponse(null);
    load();
  }

  function exportCsv() {
    if (!form) return;
    const csv = responsesToCsv(form.fields, responses);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(form.title || "form").replace(/[^\w-]+/g, "-").slice(0, 60)}-responses.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function draftProposal(r: ResponseRecord) {
    if (!form) return;
    const brief = buildProposalBrief(form.title, r, form.fields, mapping);
    saveHandoff({ slug: FORM_RESPONSE_SLUG, projectType: form.title, brief: brief.brief, clientName: brief.clientName, clientCompany: brief.clientCompany });
    router.push("/generate");
  }

  if (notFound) {
    return <Page><Empty description="Form not found"><Link href="/forms"><Button>Back to forms</Button></Link></Empty></Page>;
  }
  if (!form) return <Page><Card loading /></Page>;

  const parsedFields = fields.filter(f => f.name.trim()).map(f => ({ ...f, options: (f.optionsText ?? "").split(",").map(o => o.trim()).filter(Boolean) }));
  const mappingOptions = (field: FieldDraft) => {
    const live = parsedFields.find(p => p.id === field.id) ?? field;
    const opts: { value: string; label: string }[] = [];
    if (field.field_type === "text") opts.push(...CLIENT_TARGETS.map(t => ({ value: t.value, label: t.label })));
    if (projectId) {
      for (const d of projectDefs) {
        if (canMapToCustomField(live, d)) opts.push({ value: projectTarget(d.id), label: `Project field: ${d.name}` });
      }
    }
    const used = new Set(Object.entries(mapping).filter(([fid]) => fid !== field.id).map(([, t]) => t));
    return opts.filter(o => !used.has(o.value));
  };

  const cols = responseColumns(form.fields, responses).slice(0, 4);
  const tableColumns: TableColumnsType<ResponseRecord> = [
    { title: "Submitted", dataIndex: "created_at", width: 170, render: (d: string) => new Date(d).toLocaleString() },
    { title: "From", width: 200, render: (_, r) => r.respondent_name || r.respondent_email || <Text type="secondary">Anonymous</Text> },
    ...cols.map(c => ({
      title: c.removed ? `${c.field.name} (removed)` : c.field.name,
      ellipsis: true,
      render: (_: unknown, r: ResponseRecord) => formatAnswer(c.field, parseFormAnswers(r.answers)[c.field.id]) || "—",
    })),
    { title: "", width: 80, render: (_, r) => <Button size="small" onClick={() => setOpenResponse(r)}>Open</Button> },
  ];

  const statusTag = <Tag color={form.status === "open" ? "green" : form.status === "closed" ? "orange" : "default"}>{form.status}</Tag>;

  return (
    <Page>
      {ctx}
      <Link href="/forms" className="mb-3 inline-flex items-center gap-1 text-[13px] text-ink-500"><ArrowLeftOutlined /> Forms</Link>
      <PageHeader title={form.title} count={statusTag}
        action={<Space>
          <Button icon={<ExportOutlined />} href={publicUrl} target="_blank" disabled={form.status === "archived"}>Preview</Button>
          <Button type="primary" onClick={save} loading={saving} disabled={!dirty}>Save</Button>
        </Space>} />

      <Tabs activeKey={tab} onChange={setTab} items={[
        {
          key: "build", label: "Build",
          children: (
            <Space direction="vertical" size={16} style={{ width: "100%" }}>
              <Card title="Form details">
                <Space direction="vertical" size={12} style={{ width: "100%" }}>
                  <Input aria-label="Form title" value={title} maxLength={120} onChange={e => touch(setTitle)(e.target.value)} placeholder="Form title" />
                  <Input.TextArea aria-label="Form description" value={description} maxLength={2000} autoSize={{ minRows: 2, maxRows: 6 }}
                    onChange={e => touch(setDescription)(e.target.value)} placeholder="What this form is for (shown at the top)" />
                  <Input.TextArea aria-label="Thank-you message" value={thanks} maxLength={1000} autoSize={{ minRows: 1, maxRows: 4 }}
                    onChange={e => touch(setThanks)(e.target.value)} placeholder="Thank-you message (optional)" />
                  <Space wrap size={24}>
                    <Space><Switch checked={askContact} onChange={touch(setAskContact)} aria-label="Ask for name and email" /><Text>Ask for name and email</Text></Space>
                    <Space><Switch checked={createClient_} onChange={touch(setCreateClient)} aria-label="Add new people as leads" /><Text>Add new people to Clients as leads</Text></Space>
                  </Space>
                </Space>
              </Card>

              <Card title="Questions" extra={<Text type="secondary" style={{ fontSize: 12 }}>{fields.length}/{MAX_STANDALONE_FIELDS}</Text>}>
                <FormBuilder fields={fields} max={MAX_STANDALONE_FIELDS}
                  onChange={next => { setFields(next); setDirty(true); }}
                  renderExtra={f => {
                    const options = mappingOptions(f);
                    if (!options.length && !mapping[f.id]) return null;
                    return (
                      <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 8 }}>
                        <Text type="secondary" style={{ fontSize: 12 }}>Save answer to</Text>
                        <Select size="small" allowClear style={{ minWidth: 220 }} placeholder="Nowhere (response only)"
                          aria-label={`Save ${f.name || "field"} answer to`}
                          value={mapping[f.id]} options={options}
                          onChange={v => { setMapping(prev => { const next = { ...prev }; if (v) next[f.id] = v; else delete next[f.id]; return next; }); setDirty(true); }} />
                      </div>
                    );
                  }} />
              </Card>

              <Card title="Attach (optional)">
                <Paragraph type="secondary" style={{ fontSize: 13 }}>
                  Attached to a portal, the form shows up for that client in their portal, and answers update their client record.
                  Attached to a project, answers can fill the project&apos;s custom fields.
                </Paragraph>
                <Space wrap>
                  <Select allowClear style={{ minWidth: 240 }} placeholder="Client portal" aria-label="Client portal" value={portalId ?? undefined}
                    options={portals.map(p => ({ value: p.id, label: p.title || p.client_name || "Untitled portal" }))}
                    onChange={v => touch(setPortalId)(v ?? null)} />
                  <Select allowClear showSearch optionFilterProp="label" style={{ minWidth: 240 }} placeholder="Project" aria-label="Project" value={projectId ?? undefined}
                    options={projects.map(p => ({ value: p.id, label: p.name }))}
                    onChange={v => { touch(setProjectId)(v ?? null); if (!v) setMapping(prev => Object.fromEntries(Object.entries(prev).filter(([, t]) => !t.startsWith("project.cf.")))); }} />
                </Space>
              </Card>
            </Space>
          ),
        },
        {
          key: "share", label: "Share",
          children: (
            <Card>
              <Space direction="vertical" size={14} style={{ width: "100%" }}>
                {form.status !== "open" && <Alert type="warning" showIcon message={form.status === "closed" ? "This form is closed: the link shows a closed message." : "This form is archived: the link does not work."} />}
                <Text strong>Public link</Text>
                <Space.Compact style={{ width: "100%" }}>
                  <Input readOnly value={publicUrl} aria-label="Public link" />
                  <Button icon={<CopyOutlined />} onClick={() => { navigator.clipboard.writeText(publicUrl); msgApi.success("Link copied"); }}>Copy</Button>
                </Space.Compact>
                <Text type="secondary" style={{ fontSize: 13 }}>Anyone with this link can fill in the form; no account needed. Search engines are told not to index it.</Text>
                <Space>
                  {form.status === "open"
                    ? <Button onClick={() => setStatus("closed")}>Close form</Button>
                    : <Button type="primary" onClick={() => setStatus("open")}>Reopen form</Button>}
                </Space>
              </Space>
            </Card>
          ),
        },
        {
          key: "responses", label: `Responses (${responses.length})`,
          children: (
            <Card extra={<Button icon={<DownloadOutlined />} onClick={exportCsv} disabled={!responses.length}>Export CSV</Button>}>
              {responses.length === 0
                ? <Empty description="No responses yet. Share the link to start collecting." />
                : <Table rowKey="id" columns={tableColumns} dataSource={responses} pagination={{ pageSize: 25 }} scroll={{ x: true }} />}
            </Card>
          ),
        },
      ]} />

      <Drawer open={!!openResponse} onClose={() => setOpenResponse(null)} width={480}
        title={openResponse ? (openResponse.respondent_name || openResponse.respondent_email || "Response") : ""}
        extra={openResponse && <Button type="primary" icon={<FileTextOutlined />} onClick={() => draftProposal(openResponse)}>Draft a proposal</Button>}>
        {openResponse && (
          <Space direction="vertical" size={14} style={{ width: "100%" }} data-testid="response-detail">
            <Text type="secondary" style={{ fontSize: 12 }}>
              {new Date(openResponse.created_at).toLocaleString()} · {openResponse.source === "portal" ? "via portal" : "via link"}
              {openResponse.respondent_email ? ` · ${openResponse.respondent_email}` : ""}
            </Text>
            {openResponse.client_id && <Link href={`/clients/${openResponse.client_id}`}>Open client record</Link>}
            {responseRows(openResponse, form.fields).map((row, i) => (
              <div key={i}>
                <Text type="secondary" style={{ fontSize: 12 }}>{row.label}</Text>
                <div style={{ whiteSpace: "pre-wrap" }}>{row.value}</div>
              </div>
            ))}
            <Popconfirm title="Delete this response?" onConfirm={() => deleteResponse(openResponse)}>
              <Button danger size="small">Delete response</Button>
            </Popconfirm>
          </Space>
        )}
      </Drawer>
    </Page>
  );
}
