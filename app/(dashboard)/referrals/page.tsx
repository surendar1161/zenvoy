"use client";

import { useEffect, useState } from "react";
import { Button, Input, Space, Table, Tag, Typography, message } from "antd";
import { CopyOutlined, WhatsAppOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { Page, PageHeader, Card } from "@/components/app/ui";
import { buildWhatsAppUrl } from "@/lib/share";
import { referralLink, type ReferralRow } from "@/lib/referrals";
import type { CurrencyTotals } from "@/lib/affiliates";
import { AffiliateSection, type AffiliateInfo, type CommissionItem } from "@/components/referrals/AffiliateSection";

const { Text } = Typography;

type ApiData = {
  code: string | null;
  counts: { total: number; signedUp: number; converted: number };
  referrals: ReferralRow[];
  affiliateReady?: boolean;
  affiliate?: AffiliateInfo;
  totals?: CurrencyTotals[];
  commissions?: CommissionItem[];
};

export default function ReferralsPage() {
  const [data, setData] = useState<ApiData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [msgApi, ctx] = message.useMessage();
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/referrals");
        const body = await res.json();
        if (!res.ok) { if (!cancelled) setError(body.error ?? "Referrals are not available yet."); return; }
        let result = body as ApiData;
        if (!result.code) {
          const created = await fetch("/api/referrals", { method: "POST" });
          const createdBody = await created.json();
          if (!created.ok) { if (!cancelled) setError(createdBody.error ?? "Referrals are not available yet."); return; }
          result = { ...result, code: createdBody.code };
        }
        if (!cancelled) setData(result);
      } catch {
        if (!cancelled) setError("Could not load your referrals.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [reload]);

  const link = data?.code ? referralLink(window.location.origin, data.code) : "";

  function copy() {
    navigator.clipboard.writeText(link);
    msgApi.success("Referral link copied");
  }

  function whatsapp() {
    const text = `I use SignToShip to write proposals and contracts with AI and get them signed. You can try it free here: ${link}`;
    window.open(buildWhatsAppUrl(text), "_blank", "noopener,noreferrer");
  }

  return (
    <Page>
      {ctx}
      <PageHeader title="Referrals" sub="Share SignToShip with other freelancers, see who signs up, and earn as an affiliate." />

      {error && <Card><Text type="secondary">{error}</Text></Card>}

      {data && (
        <>
          <Card className="mb-4">
            <Text strong style={{ display: "block", marginBottom: 8 }}>Your referral link</Text>
            <Space.Compact style={{ width: "100%", maxWidth: 560 }}>
              <Input readOnly value={link} />
              <Button icon={<CopyOutlined />} onClick={copy}>Copy</Button>
            </Space.Compact>
            <div className="mt-3">
              <Button icon={<WhatsAppOutlined />} onClick={whatsapp}>Share on WhatsApp</Button>
            </div>
            <Text type="secondary" style={{ display: "block", marginTop: 12, fontSize: 12.5 }}>
              We record people who sign up through your link and who later start a paid plan. Approved affiliates earn
              commission on their payments; see below. <a href="/partners">About the program</a>
            </Text>
          </Card>

          <AffiliateSection
            ready={data.affiliateReady === true}
            affiliate={data.affiliate ?? null}
            totals={data.totals ?? []}
            commissions={data.commissions ?? []}
            onApplied={() => { msgApi.success("Application sent"); setReload(n => n + 1); }}
          />

          <div className="mb-4 grid grid-cols-3 gap-3">
            {[
              { label: "Referred", value: data.counts.total },
              { label: "Signed up", value: data.counts.signedUp },
              { label: "Started a paid plan", value: data.counts.converted },
            ].map(s => (
              <Card key={s.label}>
                <div className="text-[12.5px] text-ink-400">{s.label}</div>
                <div className="text-2xl font-semibold text-ink">{s.value}</div>
              </Card>
            ))}
          </div>

          <Card>
            <Table
              size="small"
              rowKey="id"
              pagination={false}
              locale={{ emptyText: "No one has signed up through your link yet." }}
              dataSource={data.referrals}
              columns={[
                { title: "Joined", dataIndex: "created_at", render: (v: string) => dayjs(v).format("D MMM YYYY") },
                { title: "Status", dataIndex: "status", render: (v: string) => <Tag color={v === "converted" ? "green" : "blue"}>{v === "converted" ? "Paid plan" : "Signed up"}</Tag> },
                { title: "Paid plan on", dataIndex: "converted_at", render: (v: string | null) => (v ? dayjs(v).format("D MMM YYYY") : "-") },
              ]}
            />
          </Card>
        </>
      )}

      {loading && !error && <Text type="secondary">Loading…</Text>}
    </Page>
  );
}
