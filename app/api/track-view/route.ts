import { NextRequest, NextResponse } from "next/server";
import { trackServer } from "@/lib/analytics-server";
import { executeAutomations } from "@/lib/automations/engine";
import { sendNotificationEmail } from "@/lib/email";
import { getPortalAdminClient } from "@/lib/portal-server";
import { isDocumentId, isPublicDocumentType, PUBLIC_TABLES } from "@/lib/public-document";
import { createClient } from "@/lib/supabase/server";

// A client opened a document. The page calls this twice: on opening (durationSec 0), which counts
// the view and tells the owner, and on leaving, which only records the reading time.
// Visitors cannot read the document tables, so this uses the server key.

/** Reloads within this time are the same visit, so the owner is told once. */
const SAME_VISIT_MS = 60 * 60_000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const { documentId, documentType, sectionTimes } = body ?? {};
  if (!isDocumentId(documentId) || !isPublicDocumentType(documentType)) return NextResponse.json({ ok: false });
  const durationSec = Math.min(Math.max(Math.round(Number(body.durationSec) || 0), 0), 86_400);

  const db = getPortalAdminClient();
  if (!db) {
    console.error("[track-view] the server admin client is not configured; views are not recorded");
    return NextResponse.json({ error: "Service is not configured" }, { status: 503 });
  }

  const table = PUBLIC_TABLES[documentType];
  const nameColumn = documentType === "proposal" ? "client_name" : "party_b_name";
  const { data, error } = await db.from(table).select(`user_id, view_count, ${nameColumn}`).eq("id", documentId).maybeSingle();
  if (error) {
    console.error("[track-view] query failed:", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  const doc = data as unknown as Record<string, unknown> | null;
  if (!doc) return NextResponse.json({ ok: false });

  // The owner checking their own document is not a client view.
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (user?.id === doc.user_id) return NextResponse.json({ ok: true });

  await db.from("document_views").insert({
    document_id: documentId,
    document_type: documentType,
    viewer_ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown",
    viewer_ua: req.headers.get("user-agent") ?? "",
    section_times: sectionTimes ?? {},
    duration_sec: durationSec,
  });
  if (durationSec > 0) return NextResponse.json({ ok: true });

  await trackServer("document_viewed", { type: documentType });
  await db.from(table)
    .update({ view_count: (Number(doc.view_count) || 0) + 1, last_viewed_at: new Date().toISOString() })
    .eq("id", documentId);

  const userId = doc.user_id as string;
  const type = `${documentType}_viewed`;
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("type", type).eq("document_id", documentId)
    .gte("created_at", new Date(Date.now() - SAME_VISIT_MS).toISOString());
  if ((count ?? 0) > 0) return NextResponse.json({ ok: true });

  const clientName = (doc[nameColumn] as string | null) || "Someone";
  await db.from("notifications").insert({
    user_id: userId, type, document_id: documentId, document_type: documentType,
    title: `${clientName} viewed your ${documentType}`, message: "Opened just now",
  });
  await sendNotificationEmail(userId, "proposal_viewed", { clientName, documentId, documentType });
  await executeAutomations(userId, "proposal_viewed", { clientName, documentId, documentType }).catch(console.error);

  return NextResponse.json({ ok: true });
}
