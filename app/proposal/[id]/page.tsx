"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Spin, Result, Button } from "antd";
import { loadPublicDocument } from "@/lib/load-public-document";
import BrandedProposalView from "@/components/BrandedProposalView";
import type { ProposalData } from "@/components/BrandedProposalView";
import { DEFAULT_BRAND } from "@/lib/brand";

export default function ProposalViewPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<ProposalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [expired, setExpired] = useState(false);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [showBadge, setShowBadge] = useState(false);

  const startTime = useRef(Date.now());
  const tracked = useRef(false);

  // Load the proposal through the server (with localStorage fallback)
  useEffect(() => {
    async function load() {
      const result = await loadPublicDocument("proposal", id);
      if (result.state !== "not_found") {
        if (result.state === "ok") setData(buildFromRow(result.document));
        else if (result.state === "expired") setExpired(true);
        else if (result.state === "password_required") setPasswordRequired(true);
        else setLoadFailed(true);
        setLoading(false);
        return;
      }

      // Fallback to localStorage
      try {
        const raw = localStorage.getItem(`dealpilot_full_${id}`);
        if (!raw) { setError(true); setLoading(false); return; }
        setData(JSON.parse(raw));
      } catch { setError(true); }
      setLoading(false);
    }
    load();
  }, [id]);

  // Track view on mount and track section time on unmount
  useEffect(() => {
    if (!data || tracked.current) return;
    tracked.current = true;
    fetch("/api/track-view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId: id, documentType: "proposal", durationSec: 0 }),
    });

    return () => {
      const sec = Math.round((Date.now() - startTime.current) / 1000);
      navigator.sendBeacon("/api/track-view", JSON.stringify({
        documentId: id, documentType: "proposal", durationSec: sec,
      }));
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Free-plan owners get a small "Made with SignToShip" badge on the client view.
  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    fetch(`/api/proposal-badge?id=${encodeURIComponent(id)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(j => { if (!cancelled && j?.showBadge === true) setShowBadge(true); })
      .catch(() => { /* badge is optional */ });
    return () => { cancelled = true; };
  }, [data, id]);

  async function checkPassword() {
    const result = await loadPublicDocument("proposal", id, password);
    if (result.state === "ok") {
      setPasswordRequired(false);
      setData(buildFromRow(result.document));
    } else if (result.state === "password_required") {
      setPasswordError(true);
    } else {
      setPasswordRequired(false);
      if (result.state === "expired") setExpired(true);
      else if (result.state === "failed") setLoadFailed(true);
      else setError(true);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <Spin size="large" />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <Result status="warning" title="This proposal could not be loaded"
          subTitle="Something went wrong on our side. Please try again in a moment."
          extra={<Button onClick={() => window.location.reload()}>Try again</Button>} />
      </div>
    );
  }

  if (expired) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <Result status="warning" title="This proposal has expired"
          subTitle="The sender set an expiry date. Contact them for a new link."
          extra={<Button href="/">SignToShip</Button>} />
      </div>
    );
  }

  if (passwordRequired) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-[360px] rounded-3xl border border-line bg-white p-10 shadow-float">
          <div className="mb-7 text-center">
            <div className="mb-3 text-[40px]">🔒</div>
            <h2 className="m-0 font-display text-2xl font-extrabold text-ink">Password Required</h2>
            <p className="mt-2 text-ink-500">This proposal is password protected.</p>
          </div>
          <input
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={e => { setPassword(e.target.value); setPasswordError(false); }}
            onKeyDown={e => e.key === "Enter" && checkPassword()}
            style={{ width: "100%", padding: "12px 16px", borderRadius: 10, border: `1.5px solid ${passwordError ? "#ef4444" : "#e2e8f0"}`, marginBottom: 12, fontSize: 15, boxSizing: "border-box" }}
          />
          {passwordError && <p style={{ color: "#ef4444", fontSize: 13, margin: "0 0 12px" }}>Incorrect password</p>}
          <Button type="primary" block size="large" onClick={checkPassword}
            style={{ borderRadius: 10, height: 48, fontWeight: 700 }}>
            View Proposal
          </Button>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <Result status="404" title="Proposal not found"
          subTitle="This link may have expired or the proposal was deleted. Contact the sender for a new link."
          extra={<Button href="/">Go to SignToShip</Button>} />
      </div>
    );
  }

  return <BrandedProposalView data={data} showBadge={showBadge} />;
}

function buildFromRow(row: Record<string, unknown>): ProposalData {
  return {
    id: row.id as string,
    createdAt: row.created_at as string,
    proposalText: (row.proposal_text ?? "") as string,
    freelancerName: (row.freelancer_name ?? "") as string,
    freelancerTitle: (row.freelancer_title ?? "") as string,
    freelancerEmail: (row.freelancer_email ?? "") as string,
    clientName: (row.client_name ?? "") as string,
    clientCompany: (row.client_company ?? "") as string,
    projectType: (row.project_type ?? "") as string,
    currency: (row.currency ?? "USD") as string,
    totalBudget: (row.total_budget ?? 0) as number,
    depositAmount: (row.deposit_amount ?? 0) as number,
    paymentLink: (row.payment_link ?? null) as string | null,
    tiers: (row.tiers ?? []) as [],
    addOns: (row.add_ons ?? []) as [],
    milestones: (row.milestones ?? []) as [],
    brand: (row.brand_snapshot ?? DEFAULT_BRAND) as typeof DEFAULT_BRAND,
    // Extra fields from DB
    expiresAt: row.expires_at as string | undefined,
    alreadySigned: !!(row.signed_at || row.accepted_at),
    signedAt: (row.signed_at ?? row.accepted_at) as string | undefined,
    signerName: (row.signer_name ?? undefined) as string | undefined,
    signerEmail: (row.signer_email ?? undefined) as string | undefined,
    showScheduling: row.show_scheduling !== false,
    formFields: row.form_fields ?? [],
    formAnswers: row.form_answers ?? null,
  };
}
