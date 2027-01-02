import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-auth";
import { sendPortalClientEmail } from "@/lib/email";
import { clampText, getPortalAdminClient, isValidPortalToken } from "@/lib/portal-server";

// The freelancer's portal page calls this to email the client about a message, file or invoice.
// Only the portal's owner may use it: the client also knows the token, and it sends email.
// (Emails to the freelancer are sent by /api/portal/message and /api/portal/upload.)
// POST { token, event, data }

const EVENTS = ["freelancer_message", "freelancer_file_uploaded", "invoice_sent"];

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const body = await req.json().catch(() => null);
  if (!isValidPortalToken(body?.token) || !EVENTS.includes(body?.event)) {
    return NextResponse.json({ error: "A valid token and event are required" }, { status: 400 });
  }

  const db = getPortalAdminClient();
  if (!db) {
    console.error("[portal] SUPABASE_SERVICE_ROLE_KEY is not set; clients cannot be emailed");
    return NextResponse.json({ error: "Portal service is not configured" }, { status: 503 });
  }

  // "*" so this still works before update-38 adds client_emails_enabled (the key is then absent).
  const { data: portal } = await db.from("client_portals").select("*")
    .eq("token", body.token).eq("user_id", user.id).eq("is_active", true).maybeSingle();
  if (!portal) return NextResponse.json({ error: "Portal not found" }, { status: 404 });

  if (portal.client_email && portal.client_emails_enabled !== false) {
    const data = body.data ?? {};
    await sendPortalClientEmail(portal.client_email, body.event, {
      freelancerName: clampText(data.freelancerName, 100) || clampText(user.user_metadata?.full_name, 100) || "Your contact",
      messagePreview: clampText(data.messagePreview, 200),
      fileName: clampText(data.fileName, 200) || "a file",
      invoiceTitle: clampText(data.invoiceTitle, 200) || "Invoice",
      amount: clampText(data.amount, 50),
      portalToken: portal.token,
    });
  }

  return NextResponse.json({ ok: true });
}
