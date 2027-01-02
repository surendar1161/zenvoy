import { trackServer } from "@/lib/analytics-server";
import { getPortalAdminClient } from "@/lib/portal-server";
import { NextRequest, NextResponse } from "next/server";
import { sendNotificationEmail } from "@/lib/email";
import { executeAutomations } from "@/lib/automations/engine";
import { answerRows, checkSubmittedAnswers } from "@/lib/form-fields";

export async function POST(req: NextRequest) {
  const { documentId, documentType, acceptorName, acceptorEmail, formAnswers } = await req.json();
  if (!documentId) return NextResponse.json({ error: "Missing documentId" }, { status: 400 });

  // Contracts have no "accepted" state: they are signed.
  if (documentType !== "proposal") {
    return NextResponse.json({ error: "Only proposals can be accepted without signing" }, { status: 400 });
  }

  const db = getPortalAdminClient();
  if (!db) {
    console.error("[accept-document] the server admin client is not configured; clients cannot accept");
    return NextResponse.json({ error: "Service is not configured" }, { status: 503 });
  }
  const now = new Date().toISOString();
  const table = "proposals";

  // Client form fields (PRD 11): "Accept without signing" must not skip required answers.
  const { data: doc, error: fetchErr } = await db.from(table).select("*").eq("id", documentId).maybeSingle();
  if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  if (doc.status === "accepted") return NextResponse.json({ error: "Already accepted" }, { status: 409 });
  const hasFormColumns = Object.prototype.hasOwnProperty.call(doc, "form_fields");
  const formCheck = checkSubmittedAnswers(hasFormColumns ? doc.form_fields : [], formAnswers);
  if (!formCheck.ok) {
    return NextResponse.json({ error: formCheck.message, fieldErrors: formCheck.errors }, { status: 400 });
  }

  const { error } = await db.from(table).update({
    accepted_at: now,
    status: "accepted",
    signer_name: acceptorName ?? null,
    signer_email: acceptorEmail ?? null,
    ...(hasFormColumns ? { form_answers: formCheck.answers } : {}),
  }).eq("id", documentId).neq("status", "accepted");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (doc.user_id) {
    await db.from("notifications").insert({
      user_id: doc.user_id,
      type: `${documentType}_accepted`,
      document_id: documentId,
      document_type: documentType,
      title: `✅ ${acceptorName ?? doc.client_name ?? "Client"} accepted your ${documentType}!`,
      message: `Accepted at ${new Date(now).toLocaleString()}`,
    });

    await sendNotificationEmail(doc.user_id, "proposal_accepted", {
      acceptorName: acceptorName ?? doc.client_name ?? "Client",
      documentId, documentType,
      ...(formCheck.answers ? { formAnswerRows: answerRows(doc.form_fields, formCheck.answers) } : {}),
    }).catch(console.error);

    await executeAutomations(doc.user_id, "proposal_accepted", {
      acceptorName: acceptorName ?? doc.client_name ?? "Client",
      clientName: doc.client_name ?? "Client",
      documentId, documentType,
    }).catch(console.error);
  }

  await trackServer("proposal_accepted", { type: String(documentType) });
  return NextResponse.json({ ok: true, acceptedAt: now });
}
