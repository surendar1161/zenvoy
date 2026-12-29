"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Typography } from "antd";
import { CalendarOutlined, LinkOutlined } from "@ant-design/icons";
import { buildSchedulingUrl, detectPlatform, readCalendlyBooking } from "@/lib/scheduling";

const { Text } = Typography;

interface Props {
  link: string;
  /** Where the client is, so the call is saved in the freelancer's Bookings. */
  source: { proposalId: string } | { portalToken: string };
  clientName?: string;
  clientEmail?: string;
  primaryColor?: string;
}

export default function SchedulingEmbed({ link, source, clientName, clientEmail, primaryColor = "#0ea5e9" }: Props) {
  const platform = detectPlatform(link);
  const canEmbed = platform === "calendly" || platform === "cal_com";
  // Only ever rendered after data loads in the browser, so window is available.
  const embedDomain = typeof window === "undefined" ? undefined : window.location.hostname;
  // Fixed when first shown: a new address would reload the scheduler while the client is using it.
  const [embedUrl] = useState(() => buildSchedulingUrl(link, { name: clientName, email: clientEmail, embedDomain }));
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const [time, setTime] = useState("");

  async function report(details: { eventUri?: string; scheduledAt?: string }) {
    setStatus("saving");
    setError(null);
    try {
      const res = await fetch("/api/scheduling/booked", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...source, ...details, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error);
      setStatus("saved");
    } catch (e) {
      setStatus("idle");
      setError((e instanceof Error && e.message) || "We couldn't pass this on. Please try again.");
    }
  }

  // Calendly tells the page when a call is booked. Other tools don't, so the client confirms below.
  useEffect(() => {
    if (platform !== "calendly") return;
    function onMessage(e: MessageEvent) {
      const booked = readCalendlyBooking(e.origin, e.data);
      if (booked) report(booked);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform]);

  return (
    <div style={{ borderRadius: 16, border: "1px solid #e2e8f0", overflow: "hidden", background: "#fff" }}>
      <div style={{
        padding: "16px 20px",
        background: `linear-gradient(135deg, ${primaryColor}15, ${primaryColor}08)`,
        borderBottom: "1px solid #e2e8f0",
        display: "flex", alignItems: "center", gap: 10,
      }}>
        <CalendarOutlined style={{ fontSize: 20, color: primaryColor }} />
        <div>
          <Text strong style={{ fontSize: 15, display: "block" }}>Book a Meeting</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>Select a time that works for you</Text>
        </div>
      </div>

      {canEmbed ? (
        <div style={{ position: "relative", minHeight: 600 }}>
          {!iframeLoaded && (
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc" }}>
              <Text type="secondary">Loading scheduler...</Text>
            </div>
          )}
          <iframe
            src={embedUrl}
            title="Book a meeting"
            width="100%"
            height="660"
            frameBorder="0"
            onLoad={() => setIframeLoaded(true)}
            style={{ border: "none", display: "block" }}
            allow="payment"
          />
        </div>
      ) : (
        <div style={{ padding: "40px 20px 24px", textAlign: "center" }}>
          <CalendarOutlined style={{ fontSize: 48, color: "#cbd5e1", marginBottom: 16 }} />
          <Text style={{ display: "block", fontSize: 15, marginBottom: 4 }}>
            Schedule a call to discuss your project
          </Text>
          <Text type="secondary" style={{ display: "block", fontSize: 13, marginBottom: 20 }}>
            Click below to open the scheduling page
          </Text>
          <a href={embedUrl} target="_blank" rel="noopener noreferrer">
            <Button type="primary" icon={<LinkOutlined />} size="large"
              style={{ borderRadius: 10, fontWeight: 600, background: primaryColor, borderColor: primaryColor }}>
              Open Scheduling Page
            </Button>
          </a>
        </div>
      )}

      <div style={{ padding: "16px 20px", borderTop: "1px solid #e2e8f0" }}>
        {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 12 }} />}
        {status === "saved" ? (
          <Alert type="success" showIcon title="Thanks! We've let them know you booked a call." />
        ) : (
          <form
            onSubmit={e => { e.preventDefault(); report(time ? { scheduledAt: new Date(time).toISOString() } : {}); }}
            style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}
          >
            <label htmlFor="booked-time" style={{ fontSize: 13, color: "#475569" }}>Already booked? Add the time (optional)</label>
            <input id="booked-time" type="datetime-local" value={time} onChange={e => setTime(e.target.value)}
              style={{ height: 34, padding: "0 10px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13 }} />
            <Button htmlType="submit" loading={status === "saving"} style={{ borderRadius: 8 }}>I&apos;ve booked my call</Button>
          </form>
        )}
      </div>
    </div>
  );
}
