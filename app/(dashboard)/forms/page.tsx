"use client";

/**
 * Forms list (PRD 38): create, open, duplicate, archive. Free plan = 1 active form
 * and 25 responses a month, enforced in the database (supabase/update-35-forms.sql);
 * this page only explains the limit.
 */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, Button, Dropdown, Space, Table, Tag, Typography, message } from "antd";
import { FormOutlined, MoreOutlined, PlusOutlined } from "@ant-design/icons";
import type { TableColumnsType } from "antd";
import { createClient } from "@/lib/supabase/client";
import { hasProAccess } from "@/lib/trial";
import { EmptyState, Page, PageHeader } from "@/components/app/ui";
import { FREE_FORM_LIMIT, FREE_MONTHLY_RESPONSES, limitErrorKind, type FormStatus } from "@/lib/forms";
import { CLIENT_DETAILS_PRESET } from "@/lib/form-fields";
import { loadBrand } from "@/lib/brand";

const { Text } = Typography;

interface FormRow {
  id: string; title: string; status: FormStatus; created_at: string; token: string;
  fields: unknown[]; responses: { count: number }[];
}

const STATUS_COLOR: Record<FormStatus, string> = { open: "green", closed: "orange", archived: "default" };
const LIMIT_MESSAGE = `The Free plan includes ${FREE_FORM_LIMIT} active form. Archive it or upgrade to Pro for unlimited forms.`;

function brandSnapshot() {
  const b = loadBrand();
  return { primaryColor: b.primaryColor, companyName: b.companyName || undefined };
}

export default function FormsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<FormRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPro, setIsPro] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [msgApi, ctx] = message.useMessage();

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const [formsRes, subRes, profileRes] = await Promise.all([
      supabase.from("forms").select("id, title, status, created_at, token, fields, responses:form_responses(count)").order("created_at", { ascending: false }),
      supabase.from("subscriptions").select("plan").maybeSingle(),
      user ? supabase.from("profiles").select("trial_ends_at").eq("id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    if (formsRes.error) {
      if (/relation .*forms.* does not exist|42P01/.test(`${formsRes.error.code} ${formsRes.error.message}`)) setUnavailable(true);
      else msgApi.error(`Could not load forms: ${formsRes.error.message}`);
    }
    setRows((formsRes.data ?? []) as FormRow[]);
    setIsPro(hasProAccess(subRes.data?.plan ?? "free", profileRes.data?.trial_ends_at ?? null));
    setLoading(false);
  }, [msgApi]);

  useEffect(() => { load(); }, [load]);

  async function create() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const fields = CLIENT_DETAILS_PRESET.map((p, i) => ({ ...p, id: `f${Date.now().toString(36)}${i}` }));
    const { data, error } = await supabase.from("forms").insert({
      user_id: user.id, title: "Client intake form",
      description: "A few questions so we can prepare an accurate proposal for you.",
      fields, brand: brandSnapshot(),
    }).select("id").single();
    if (error) { msgApi.error(limitErrorKind(error.message) === "form_limit" ? LIMIT_MESSAGE : error.message); return; }
    router.push(`/forms/${data.id}`);
  }

  async function duplicate(row: FormRow) {
    const supabase = createClient();
    const { data: src } = await supabase.from("forms").select("*").eq("id", row.id).single();
    if (!src) return;
    const { id: _id, token: _t, created_at: _c, updated_at: _u, ...rest } = src;
    void _id; void _t; void _c; void _u;
    const { error } = await supabase.from("forms").insert({ ...rest, title: `${src.title} (copy)`.slice(0, 120), status: "open", portal_id: null, project_id: null });
    if (error) { msgApi.error(limitErrorKind(error.message) === "form_limit" ? LIMIT_MESSAGE : error.message); return; }
    msgApi.success("Form duplicated");
    load();
  }

  async function setStatus(row: FormRow, status: FormStatus) {
    const { error } = await createClient().from("forms").update({ status }).eq("id", row.id);
    if (error) { msgApi.error(limitErrorKind(error.message) === "form_limit" ? LIMIT_MESSAGE : error.message); return; }
    load();
  }

  async function remove(row: FormRow) {
    const { error } = await createClient().from("forms").delete().eq("id", row.id);
    if (error) { msgApi.error(error.message); return; }
    msgApi.success("Form and its responses deleted");
    load();
  }

  const columns: TableColumnsType<FormRow> = [
    { title: "Form", dataIndex: "title", render: (t: string, r) => <Link href={`/forms/${r.id}`} className="font-semibold">{t}</Link> },
    { title: "Status", dataIndex: "status", width: 110, render: (s: FormStatus) => <Tag color={STATUS_COLOR[s]}>{s}</Tag> },
    { title: "Fields", width: 80, render: (_, r) => (Array.isArray(r.fields) ? r.fields.length : 0) },
    { title: "Responses", width: 110, render: (_, r) => r.responses?.[0]?.count ?? 0 },
    { title: "Created", dataIndex: "created_at", width: 130, render: (d: string) => new Date(d).toLocaleDateString() },
    {
      title: "", width: 60, render: (_, r) => (
        <Dropdown trigger={["click"]} menu={{ items: [
          { key: "open", label: <Link href={`/forms/${r.id}`}>Edit</Link> },
          { key: "dup", label: "Duplicate", onClick: () => duplicate(r) },
          r.status === "archived"
            ? { key: "restore", label: "Restore", onClick: () => setStatus(r, "open") }
            : { key: "archive", label: "Archive", onClick: () => setStatus(r, "archived") },
          { type: "divider" },
          { key: "delete", danger: true, label: "Delete with responses", onClick: () => remove(r) },
        ] }}>
          <Button type="text" icon={<MoreOutlined />} aria-label={`Actions for ${r.title}`} />
        </Dropdown>
      ),
    },
  ];

  const active = rows.filter(r => r.status !== "archived").length;

  return (
    <Page>
      {ctx}
      <PageHeader title="Forms" sub="Intake and onboarding forms you can share as a link or attach to a client portal or project."
        count={rows.length ? `${rows.length}` : undefined}
        action={<Button type="primary" icon={<PlusOutlined />} onClick={create} disabled={unavailable}>New form</Button>} />
      {unavailable && <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="Forms need a database update" description="Apply supabase/update-35-forms.sql in the Supabase SQL editor to turn on forms." />}
      {!isPro && !unavailable && (
        <Alert type="info" showIcon style={{ marginBottom: 16 }}
          message={`Free plan: ${active}/${FREE_FORM_LIMIT} active form, ${FREE_MONTHLY_RESPONSES} responses a month, "Made with SignToShip" footer.`}
          action={<Button size="small" href="/subscription">Upgrade</Button>} />
      )}
      {!loading && rows.length === 0 && !unavailable ? (
        <EmptyState icon={<FormOutlined />} title="No forms yet" body="Start with a client intake form. Share the link with new leads, and turn any response into a drafted proposal.">
          <Button type="primary" icon={<PlusOutlined />} onClick={create}>Create your first form</Button>
        </EmptyState>
      ) : (
        <Table rowKey="id" columns={columns} dataSource={rows} loading={loading} pagination={false} />
      )}
      <Space style={{ marginTop: 12 }}><Text type="secondary" style={{ fontSize: 12 }}>Responses are visible only to you.</Text></Space>
    </Page>
  );
}
