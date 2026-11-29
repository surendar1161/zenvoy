"use client";

import { Alert, Button, Progress, Space, Tag, Typography } from "antd";
import { FileTextOutlined, StopOutlined } from "@ant-design/icons";
import { PLATFORM_PROFILES, type PlatformId, type TeamMatch, type Verdict } from "@/lib/job-fit";

const { Text, Title } = Typography;

/** One scored job, either fresh from the API or loaded from history. */
export interface FitView {
  id: string;
  platform: PlatformId;
  title: string;
  score: number;
  verdict: Verdict;
  matched: string[];
  gaps: string[];
  redFlags: string[];
  suggestedRate: string | null;
  teamMatch: TeamMatch[];
  summary: string;
  /** Only present for a fresh score; not stored with history rows. */
  breakdown?: { coverage: number; budget: number; preference: number };
}

const VERDICT_STYLE: Record<Verdict, { color: string; label: string; stroke: string; note: string }> = {
  bid:   { color: "green",  label: "Worth bidding",  stroke: "#16a34a", note: "Your skills line up well with what this client asked for." },
  maybe: { color: "gold",   label: "Maybe",          stroke: "#d97706", note: "Some of the fit is there. Check the gaps before you spend time on a proposal." },
  skip:  { color: "red",    label: "Probably skip",  stroke: "#dc2626", note: "Not a strong match for your skills or terms. Your time may be better spent elsewhere." },
};

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ minWidth: 150 }}>
      <Text type="secondary" style={{ fontSize: 12 }}>{label}</Text>
      <Progress percent={value} size="small" showInfo={false} strokeColor="#0ea5e9" />
    </div>
  );
}

export default function FitResultCard({
  fit, onDraft, onSkip, busy,
}: { fit: FitView; onDraft: () => void; onSkip: () => void; busy?: boolean }) {
  const v = VERDICT_STYLE[fit.verdict];
  return (
    <div data-testid="fit-result" style={{ border: "1px solid #e2e8f0", borderRadius: 16, padding: 20, background: "#fff" }}>
      <Space size={20} align="start" wrap>
        <Progress type="circle" percent={fit.score} size={96} strokeColor={v.stroke}
          format={p => <span data-testid="fit-score" style={{ fontWeight: 700 }}>{p}</span>} />
        <div style={{ maxWidth: 560 }}>
          <Space size={8} wrap>
            <Tag color={v.color} style={{ borderRadius: 20, fontWeight: 600 }} data-testid="fit-verdict">{v.label}</Tag>
            <Tag style={{ borderRadius: 20 }}>{PLATFORM_PROFILES[fit.platform].label}</Tag>
          </Space>
          <Title level={5} style={{ margin: "8px 0 4px" }}>{fit.title}</Title>
          <Text type="secondary" style={{ fontSize: 13 }}>{v.note}</Text>
          {fit.summary && <Text style={{ display: "block", marginTop: 8, fontSize: 13 }}>{fit.summary}</Text>}
        </div>
      </Space>

      {fit.breakdown && (
        <Space size={24} wrap style={{ marginTop: 16 }}>
          <Bar label="Skills match" value={fit.breakdown.coverage} />
          <Bar label="Budget" value={fit.breakdown.budget} />
          <Bar label="Your preferences" value={fit.breakdown.preference} />
        </Space>
      )}

      <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
        <div>
          <Text strong style={{ fontSize: 13 }}>Skills you have that they asked for</Text>
          <div style={{ marginTop: 6 }}>
            {fit.matched.length === 0 ? <Text type="secondary">None found</Text>
              : fit.matched.map(s => <Tag key={s} color="green" style={{ borderRadius: 20 }}>{s}</Tag>)}
          </div>
        </div>
        <div>
          <Text strong style={{ fontSize: 13 }}>Gaps</Text>
          <div style={{ marginTop: 6 }}>
            {fit.gaps.length === 0 ? <Text type="secondary">No gaps found</Text>
              : fit.gaps.map(s => <Tag key={s} style={{ borderRadius: 20 }}>{s}</Tag>)}
          </div>
        </div>
        {fit.redFlags.length > 0 && (
          <Alert type="warning" showIcon message="Things to watch"
            description={<ul style={{ margin: 0, paddingLeft: 18 }}>{fit.redFlags.map(f => <li key={f}>{f}</li>)}</ul>} />
        )}
        {fit.suggestedRate && (
          <Text style={{ fontSize: 13 }}>Your usual rate: <Text strong>{fit.suggestedRate}</Text></Text>
        )}
        {fit.teamMatch.length > 0 && (
          <div data-testid="team-match">
            <Text strong style={{ fontSize: 13 }}>Best fit on your team</Text>
            {fit.teamMatch.map(m => (
              <div key={m.memberId} style={{ marginTop: 6 }}>
                <Text>{m.name}</Text>{" "}
                <Text type="secondary" style={{ fontSize: 12 }}>covers {m.coverage}% ({m.matched.join(", ")})</Text>
              </div>
            ))}
          </div>
        )}
      </div>

      <Space style={{ marginTop: 18 }} wrap>
        <Button type="primary" icon={<FileTextOutlined />} onClick={onDraft} loading={busy} data-testid="draft-proposal">
          Draft proposal
        </Button>
        <Button icon={<StopOutlined />} onClick={onSkip} disabled={busy}>Skip this job</Button>
      </Space>
    </div>
  );
}
