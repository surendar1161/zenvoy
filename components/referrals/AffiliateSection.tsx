"use client";

/**
 * Affiliate part of the Referrals page: apply form, pending/rejected notice, or (when approved)
 * earnings on hold / payable / paid and the commission list. Data comes from GET /api/referrals.
 */

import { useState } from "react";
import { Alert, Button, Form, Input, Select, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { Card } from "@/components/app/ui";
import { formatMinor, COMMISSION_RATE_PERCENT, COMMISSION_WINDOW_MONTHS, PAYOUT_HOLD_DAYS, type CurrencyTotals } from "@/lib/affiliates";

const { Text, Title } = Typography;

export type AffiliateInfo = { status: string; applied_at: string; decision_note: string | null } | null;
export type CommissionItem = { id: string; kind: string; currency: string; commission_minor: number; occurred_at: string; payable_at: string; payout_id: string | null };

interface Props {
  ready: boolean;
  affiliate: AffiliateInfo;
  totals: CurrencyTotals[];
  commissions: CommissionItem[];
  onApplied: () => void;
}

const CHANNELS = [
  { value: "youtube", label: "YouTube" },
  { value: "newsletter", label: "Newsletter" },
  { value: "blog", label: "Blog or website" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "community", label: "Community (Telegram, WhatsApp, Reddit, Discord)" },
  { value: "other", label: "Other" },
];

function ApplyForm({ onApplied }: { onApplied: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(values: Record<string, string>) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/affiliates/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      const body = await res.json();
      if (!res.ok) { setError(body.error ?? "Could not send your application."); return; }
      onApplied();
    } catch {
      setError("Could not send your application. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Form layout="vertical" onFinish={submit} requiredMark={false} style={{ maxWidth: 560 }}>
      <Form.Item name="full_name" label="Your name" rules={[{ required: true, message: "Enter your name" }]}><Input /></Form.Item>
      <Form.Item name="channel_type" label="Where will you promote SignToShip?" rules={[{ required: true, message: "Choose one" }]}>
        <Select options={CHANNELS} placeholder="Choose one" />
      </Form.Item>
      <Form.Item name="channel_url" label="Link to your channel, newsletter or profile" rules={[{ required: true, message: "Add the link" }]}>
        <Input placeholder="https://" />
      </Form.Item>
      <Form.Item name="audience_size" label="Audience size (optional)"><Input placeholder="e.g. 12k subscribers" /></Form.Item>
      <Form.Item name="country" label="Country" rules={[{ required: true, message: "Enter your country" }]}><Input /></Form.Item>
      <Form.Item name="payout_method" label="How should we pay you?" rules={[{ required: true, message: "Choose one" }]}>
        <Select options={[{ value: "paypal", label: "PayPal" }, { value: "wise", label: "Wise" }]} placeholder="Choose one" />
      </Form.Item>
      <Form.Item name="payout_email" label="PayPal or Wise account email" rules={[{ required: true, type: "email", message: "Enter a valid email" }]}><Input /></Form.Item>
      <Form.Item name="pitch" label="How will you promote it? (optional)"><Input.TextArea rows={3} maxLength={600} /></Form.Item>
      {error && <Alert type="error" showIcon message={error} className="mb-3" />}
      <Text type="secondary" style={{ display: "block", fontSize: 12.5, marginBottom: 12 }}>
        By applying you agree to the <a href="/partners#terms" target="_blank" rel="noopener noreferrer">affiliate terms</a>.
      </Text>
      <Button type="primary" htmlType="submit" loading={saving}>Apply</Button>
    </Form>
  );
}

export function AffiliateSection({ ready, affiliate, totals, commissions, onApplied }: Props) {
  if (!ready) return null;

  const header = (
    <>
      <Title level={5} style={{ marginTop: 0 }}>Affiliate program</Title>
      <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
        Earn {COMMISSION_RATE_PERCENT}% of every payment from customers you refer, for {COMMISSION_WINDOW_MONTHS} months. Paid monthly
        by PayPal or Wise after a {PAYOUT_HOLD_DAYS}-day hold. <a href="/partners">How it works</a>
      </Text>
    </>
  );

  if (!affiliate || affiliate.status === "rejected") {
    return (
      <Card className="mb-4">
        {header}
        {affiliate?.status === "rejected" && (
          <Alert className="mb-4" type="warning" showIcon
            message="Your last application was not approved."
            description={affiliate.decision_note ?? "You can update your details and apply again."} />
        )}
        <ApplyForm onApplied={onApplied} />
      </Card>
    );
  }

  if (affiliate.status === "pending") {
    return (
      <Card className="mb-4">
        {header}
        <Alert type="info" showIcon message="Application received"
          description={`Sent on ${dayjs(affiliate.applied_at).format("D MMM YYYY")}. We review applications by hand and will notify you here. You can share your link meanwhile; referrals are recorded and start earning from approval.`} />
      </Card>
    );
  }

  return (
    <Card className="mb-4">
      {header}
      <Tag color="green" className="mb-3">Approved affiliate</Tag>
      {totals.length === 0 ? (
        <Text type="secondary" style={{ display: "block" }}>No commission yet. It appears here when someone you referred pays.</Text>
      ) : (
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {totals.map(t => [
            { label: `On hold (${t.currency})`, value: t.onHold, hint: `Payable ${PAYOUT_HOLD_DAYS} days after each payment` },
            { label: `Payable (${t.currency})`, value: t.payable, hint: t.canPayOut ? "Included in the next monthly payout" : `Paid out from ${formatMinor(t.currency, t.minPayout)}` },
            { label: `Paid (${t.currency})`, value: t.paid, hint: "Sent to you so far" },
          ].map(s => (
            <div key={s.label} className="rounded-xl border border-gray-200 p-3">
              <div className="text-[12.5px] text-ink-400">{s.label}</div>
              <div className="text-xl font-semibold text-ink">{formatMinor(t.currency, s.value)}</div>
              <div className="text-[11.5px] text-ink-400">{s.hint}</div>
            </div>
          )))}
        </div>
      )}
      {commissions.length > 0 && (
        <Table size="small" rowKey="id" pagination={{ pageSize: 10 }} dataSource={commissions}
          columns={[
            { title: "Date", dataIndex: "occurred_at", render: (v: string) => dayjs(v).format("D MMM YYYY") },
            { title: "Type", dataIndex: "kind", render: (v: string) => <Tag color={v === "refund" ? "red" : "blue"}>{v === "refund" ? "Refund" : "Payment"}</Tag> },
            { title: "Commission", render: (_: unknown, r: CommissionItem) => formatMinor(r.currency, r.commission_minor) },
            { title: "Status", render: (_: unknown, r: CommissionItem) => r.payout_id ? <Tag color="green">Paid</Tag> : dayjs(r.payable_at).isAfter(dayjs()) ? <Tag>On hold until {dayjs(r.payable_at).format("D MMM")}</Tag> : <Tag color="gold">Payable</Tag> },
          ]} />
      )}
    </Card>
  );
}
