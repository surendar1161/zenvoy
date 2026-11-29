"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, Button, Card, Input, Progress, Select, Space, Table, Tag, Typography, message } from "antd";
import { EditOutlined, ThunderboltOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { createClient } from "@/lib/supabase/client";
import { Page, PageHeader } from "@/components/app/ui";
import { Button as BrandButton } from "@/components/site/ui";
import FitResultCard, { type FitView } from "@/components/opportunities/FitResultCard";
import SkillsProfileDrawer from "@/components/opportunities/SkillsProfileDrawer";
import { useSkillProfile } from "@/lib/use-skill-profile";
import { MAX_JOB_TEXT, PLATFORM_IDS, PLATFORM_PROFILES, type PlatformId, type TeamMatch, type Verdict } from "@/lib/job-fit";

const { Text } = Typography;
const { TextArea } = Input;

type Usage = { used: number; limit: number | "unlimited" };
type Status = "new" | "bid" | "skipped" | "won" | "lost";

interface HistoryRow {
  id: string; platform: PlatformId; title: string; fit_score: number; verdict: Verdict; status: Status;
  created_at: string; matched_skills: string[]; gaps: string[]; red_flags: string[];
  suggested_rate: string | null; team_match: TeamMatch[] | null; parsed: { summary?: string } | null;
}

const VERDICT_COLOR: Record<Verdict, string> = { bid: "green", maybe: "gold", skip: "red" };
const STATUS_OPTIONS: Array<{ value: Status; label: string }> = [
  { value: "new", label: "New" }, { value: "bid", label: "Bid sent" }, { value: "skipped", label: "Skipped" },
  { value: "won", label: "Won" }, { value: "lost", label: "Lost" },
];

function rowToFit(r: HistoryRow): FitView {
  return {
    id: r.id, platform: r.platform, title: r.title, score: r.fit_score, verdict: r.verdict,
    matched: r.matched_skills ?? [], gaps: r.gaps ?? [], redFlags: r.red_flags ?? [],
    suggestedRate: r.suggested_rate, teamMatch: Array.isArray(r.team_match) ? r.team_match : [],
    summary: r.parsed?.summary ?? "",
  };
}

export default function OpportunitiesPage() {
  const router = useRouter();
  const [msgApi, ctx] = message.useMessage();
  const { profile, exists, loading: profileLoading, save } = useSkillProfile();

  const [jobPost, setJobPost] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [platform, setPlatform] = useState<PlatformId | "auto">("auto");
  const [scoring, setScoring] = useState(false);
  const [result, setResult] = useState<FitView | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerNotice, setDrawerNotice] = useState<string | undefined>();
  const [limitHit, setLimitHit] = useState(false);

  const loadUsage = useCallback(async () => {
    const res = await fetch("/api/job-fit");
    if (res.ok) setUsage(await res.json());
  }, []);

  const loadHistory = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.from("job_opportunities")
      .select("id, platform, title, fit_score, verdict, status, created_at, matched_skills, gaps, red_flags, suggested_rate, team_match, parsed")
      .order("created_at", { ascending: false }).limit(25);
    setHistory((data ?? []) as HistoryRow[]);
  }, []);

  useEffect(() => { loadUsage(); loadHistory(); }, [loadUsage, loadHistory]);

  async function score() {
    if (!exists) { setDrawerNotice("Add your skills first, then paste the job again."); setDrawerOpen(true); return; }
    setScoring(true);
    setResult(null);
    setLimitHit(false);
    try {
      const res = await fetch("/api/job-fit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobPost, sourceUrl: sourceUrl || undefined, platform: platform === "auto" ? undefined : platform }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "no_skills") { setDrawerNotice(data.error); setDrawerOpen(true); }
        else if (data.code === "limit_reached") { setLimitHit(true); if (data.used != null) setUsage({ used: data.used, limit: data.limit }); }
        else msgApi.error(data.error ?? "Could not score this job.");
        return;
      }
      setResult({
        id: data.id, platform: data.platform, title: data.title, score: data.score, verdict: data.verdict,
        matched: data.matched, gaps: data.gaps, redFlags: data.redFlags, suggestedRate: data.suggestedRate,
        teamMatch: data.teamMatch ?? [], summary: data.extraction?.summary ?? "", breakdown: data.breakdown,
      });
      setUsage(data.usage);
      loadHistory();
    } catch {
      msgApi.error("Could not reach the server. Please try again.");
    } finally {
      setScoring(false);
    }
  }

  async function setStatus(id: string, status: Status) {
    const supabase = createClient();
    const { error } = await supabase.from("job_opportunities").update({ status }).eq("id", id);
    if (error) { msgApi.error("Could not update the status."); return; }
    setHistory(prev => prev.map(r => (r.id === id ? { ...r, status } : r)));
  }

  async function skip() {
    if (!result) return;
    await setStatus(result.id, "skipped");
    setResult(null);
    setJobPost("");
    setSourceUrl("");
    msgApi.success("Marked as skipped");
  }

  const limitLabel = !usage ? "" : usage.limit === "unlimited" ? "Unlimited on your plan" : `${usage.used} of ${usage.limit} scores used this month`;
  const percent = usage && usage.limit !== "unlimited" ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

  return (
    <Page>
      {ctx}
      <PageHeader
        title="Opportunities"
        sub="Paste a job from anywhere and see whether it is right for your skills before you spend time on a proposal."
        count="New"
        action={<BrandButton onClick={() => { setDrawerNotice(undefined); setDrawerOpen(true); }}><EditOutlined /> {exists ? "Edit skills profile" : "Set up skills profile"}</BrandButton>}
      />

      {!profileLoading && !exists && (
        <Alert type="info" showIcon style={{ marginBottom: 16 }} message="Start by telling DealPilot what you are good at"
          description="Add your skills, services and rates once. Every job you paste is then compared with them."
          action={<Button type="primary" onClick={() => { setDrawerNotice(undefined); setDrawerOpen(true); }}>Add skills</Button>} />
      )}

      {exists && (
        <div style={{ marginBottom: 16 }} data-testid="profile-summary">
          <Text type="secondary" style={{ fontSize: 12 }}>Scoring against:</Text>{" "}
          {profile.skills.slice(0, 10).map(s => <Tag key={s} style={{ borderRadius: 20 }}>{s}</Tag>)}
          {profile.skills.length > 10 && <Text type="secondary" style={{ fontSize: 12 }}>+{profile.skills.length - 10} more</Text>}
        </div>
      )}

      <Card style={{ borderRadius: 16, marginBottom: 20 }}>
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          <TextArea rows={8} value={jobPost} onChange={e => setJobPost(e.target.value)} maxLength={MAX_JOB_TEXT} showCount
            placeholder="Paste the job post here: from Upwork, LinkedIn, Fiverr, an email, a message from a client, anywhere."
            data-testid="job-post-input" />
          <Space wrap style={{ width: "100%" }}>
            <Input style={{ width: 320 }} value={sourceUrl} onChange={e => setSourceUrl(e.target.value)}
              placeholder="Link to the post (optional, only saved as a reference)" />
            <Select<PlatformId | "auto"> style={{ width: 200 }} value={platform} onChange={setPlatform}
              options={[{ value: "auto", label: "Detect the platform" }, ...PLATFORM_IDS.map(id => ({ value: id, label: PLATFORM_PROFILES[id].label }))]} />
            <Button type="primary" icon={<ThunderboltOutlined />} loading={scoring} disabled={jobPost.trim().length < 30}
              onClick={score} data-testid="score-job">Score this job</Button>
          </Space>
          <Text type="secondary" style={{ fontSize: 12 }}>
            DealPilot never opens the link or logs in to any job site. It only reads the text you paste.
          </Text>
          {usage && (
            <div data-testid="job-fit-usage">
              <Text type="secondary" style={{ fontSize: 12 }}>{limitLabel}</Text>
              {usage.limit !== "unlimited" && <Progress percent={percent} size="small" showInfo={false} strokeColor={percent >= 100 ? "#ef4444" : "#0ea5e9"} />}
            </div>
          )}
          {limitHit && (
            <Alert type="warning" showIcon data-testid="job-fit-limit" message="You have used all your free scores this month."
              description={<Link href="/subscription">Upgrade to Pro for unlimited job-fit scoring</Link>} />
          )}
        </Space>
      </Card>

      {result && (
        <div style={{ marginBottom: 24 }}>
          <FitResultCard fit={result} onSkip={skip} onDraft={() => router.push(`/generate?fit=${result.id}`)} />
        </div>
      )}

      <Card title="Recent opportunities" style={{ borderRadius: 16 }} styles={{ body: { padding: 0 } }}>
        <Table<HistoryRow> rowKey="id" dataSource={history} pagination={false} size="middle" scroll={{ x: "max-content" }}
          locale={{ emptyText: "No jobs scored yet. Paste one above." }}
          columns={[
            { title: "Job", dataIndex: "title", width: 280, ellipsis: true,
              render: (t: string, r) => <a onClick={() => { setResult(rowToFit(r)); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{t || "Untitled job"}</a> },
            { title: "Platform", dataIndex: "platform", width: 130, render: (p: PlatformId) => PLATFORM_PROFILES[p]?.label ?? p },
            { title: "Fit", dataIndex: "fit_score", width: 140, render: (s: number, r) => <Space size={6}><Text strong>{s}</Text><Tag color={VERDICT_COLOR[r.verdict]} style={{ margin: 0 }}>{r.verdict}</Tag></Space> },
            { title: "Status", dataIndex: "status", width: 140,
              render: (s: Status, r) => <Select size="small" value={s} style={{ width: 110 }} options={STATUS_OPTIONS} onChange={v => setStatus(r.id, v)} /> },
            { title: "Scored", dataIndex: "created_at", width: 120, render: (d: string) => dayjs(d).format("MMM D, YYYY") },
          ]} />
      </Card>

      <SkillsProfileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} profile={profile} onSave={save} notice={drawerNotice} />
    </Page>
  );
}
