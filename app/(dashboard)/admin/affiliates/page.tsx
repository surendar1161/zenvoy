"use client";

/**
 * Owner-only affiliate administration: review applications, approve or reject, see what each
 * affiliate is owed, and record a payout after sending it by PayPal or Wise.
 * Access is enforced by /api/admin/affiliates (ADMIN_EMAILS); others see "not available".
 */

import { useCallback, useEffect, useState } from "react";
import { Button, Input, Modal, Space, Table, Tag, Typography, message } from "antd";
import dayjs from "dayjs";
import { Page, PageHeader, Card } from "@/components/app/ui";
import { formatMinor, type CurrencyTotals } from "@/lib/affiliates";

const { Text } = Typography;

type Row = {
  user_id: string; status: string; full_name: string; channel_type: string; channel_url: string;
  audience_size: string | null; country: string; payout_method: string; payout_email: string;
  pitch: string | null; applied_at: string; decision_note: string | null;
  referred: number; converted: number; totals: CurrencyTotals[];
};

const STATUS_COLOR: Record<string, string> = { pending: "gold", approved: "green", rejected: "red" };

export default function AffiliateAdminPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msgApi, ctx] = message.useMessage();

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/affiliates");
      const body = await res.json();
      if (!res.ok) { setError(res.status === 404 ? "This page is not available." : body.error ?? "Could not load affiliates."); return; }
      setRows(body.affiliates as Row[]);
    } catch {
      setError("Could not load affiliates.");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(payload: Record<string, unknown>, ok: string) {
    setBusy(String(payload.userId));
    try {
      const res = await fetch("/api/admin/affiliates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await res.json();
      if (!res.ok) { msgApi.error(body.error ?? "Action failed"); return; }
      msgApi.success(ok);
      await load();
    } finally {
      setBusy(null);
    }
  }

  function reject(r: Row) {
    let note = "";
    Modal.confirm({
      title: `Reject ${r.full_name}?`,
      content: <Input.TextArea rows={3} placeholder="Optional note shown to the applicant" onChange={e => { note = e.target.value; }} />,
      okText: "Reject",
      okButtonProps: { danger: true },
      onOk: () => act({ action: "reject", userId: r.user_id, note }, "Application rejected"),
    });
  }

  function payout(r: Row, t: CurrencyTotals) {
    let reference = "";
    Modal.confirm({
      title: `Record payout of ${formatMinor(t.currency, t.payable)} to ${r.full_name}`,
      content: (
        <div>
          <p>Send the money first by {r.payout_method === "wise" ? "Wise" : "PayPal"} to <strong>{r.payout_email}</strong>, then record it here.</p>
          <Input placeholder="Transaction reference (optional)" onChange={e => { reference = e.target.value; }} />
        </div>
      ),
      okText: "I've paid, record it",
      onOk: () => act({ action: "payout", userId: r.user_id, currency: t.currency, reference }, "Payout recorded"),
    });
  }

  return (
    <Page>
      {ctx}
      <PageHeader title="Affiliates (owner)" sub="Approve applications and record monthly payouts." />
      {error && <Card><Text type="secondary">{error}</Text></Card>}
      {rows && (
        <Card>
          <Table
            size="small"
            rowKey="user_id"
            dataSource={rows}
            pagination={{ pageSize: 20 }}
            locale={{ emptyText: "No applications yet." }}
            expandable={{ expandedRowRender: r => <Text>{r.pitch ?? "No pitch given."}</Text>, rowExpandable: r => !!r.pitch }}
            columns={[
              { title: "Applied", dataIndex: "applied_at", render: (v: string) => dayjs(v).format("D MMM YYYY") },
              { title: "Name", render: (_: unknown, r: Row) => <div><div>{r.full_name}</div><Text type="secondary" style={{ fontSize: 12 }}>{r.country}</Text></div> },
              { title: "Channel", render: (_: unknown, r: Row) => <div><a href={r.channel_url} target="_blank" rel="noopener noreferrer">{r.channel_type}</a><div><Text type="secondary" style={{ fontSize: 12 }}>{r.audience_size ?? ""}</Text></div></div> },
              { title: "Status", dataIndex: "status", render: (v: string) => <Tag color={STATUS_COLOR[v]}>{v}</Tag> },
              { title: "Referred / paid", render: (_: unknown, r: Row) => `${r.referred} / ${r.converted}` },
              {
                title: "Commission",
                render: (_: unknown, r: Row) => r.totals.length === 0 ? "-" : (
                  <Space direction="vertical" size={2}>
                    {r.totals.map(t => (
                      <div key={t.currency} style={{ fontSize: 12 }}>
                        Hold {formatMinor(t.currency, t.onHold)} · Payable <strong>{formatMinor(t.currency, t.payable)}</strong> · Paid {formatMinor(t.currency, t.paid)}
                        {t.payable > 0 && (
                          <Button size="small" type="link" disabled={!t.canPayOut} title={t.canPayOut ? "" : `Below the ${formatMinor(t.currency, t.minPayout)} minimum`} onClick={() => payout(r, t)}>Record payout</Button>
                        )}
                      </div>
                    ))}
                  </Space>
                ),
              },
              {
                title: "",
                render: (_: unknown, r: Row) => (
                  <Space>
                    {r.status !== "approved" && <Button size="small" type="primary" loading={busy === r.user_id} onClick={() => act({ action: "approve", userId: r.user_id }, "Approved")}>Approve</Button>}
                    {r.status !== "rejected" && <Button size="small" danger loading={busy === r.user_id} onClick={() => reject(r)}>Reject</Button>}
                  </Space>
                ),
              },
            ]}
          />
        </Card>
      )}
      {!rows && !error && <Text type="secondary">Loading…</Text>}
    </Page>
  );
}
