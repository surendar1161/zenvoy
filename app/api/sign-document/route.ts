import { trackServer } from "@/lib/analytics-server";
import { createClient as createSupabase } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { sendNotificationEmail } from "@/lib/email";
import { executeAutomations } from "@/lib/automations/engine";
import { answerRows, checkSubmittedAnswers } from "@/lib/form-fields";

// Use service role if available (bypasses RLS), otherwise use anon key
// with public signing RLS policies in place
function getClient() {
  return createSupabase(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function POST(req: NextRequest) {
  const { documentId, documentType, signerName, signerEmail, signatureData, signatureType, formAnswers } = await req.json();

  if (!documentId || !signerName || !signatureData) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  if (!["proposal", "contract"].includes(documentType)) {
    return NextResponse.json({ error: "Invalid document type" }, { status: 400 });
  }

  const db = getClient();
  const table = documentType === "proposal" ? "proposals" : "contracts";

  // Fetch document — works with service role (bypasses RLS) or with public signing policy.
  // "*" so this still works before update-34 adds form_fields (the key is then absent).
  const { data: doc, error: fetchErr } = await db
    .from(table)
    .select("*")
    .eq("id", documentId)
    .maybeSingle();

  if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  if (!doc)     return NextResponse.json({ error: "Document not found" }, { status: 404 });
  if (doc.status === "signed") return NextResponse.json({ error: "Already signed" }, { status: 409 });

  // Client form fields (PRD 11): required answers must be valid before signing.
  const hasFormColumns = Object.prototype.hasOwnProperty.call(doc, "form_fields");
  const formCheck = checkSubmittedAnswers(hasFormColumns ? doc.form_fields : [], formAnswers);
  if (!formCheck.ok) {
    return NextResponse.json({ error: formCheck.message, fieldErrors: formCheck.errors }, { status: 400 });
  }

  const ip  = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const ua  = req.headers.get("user-agent") ?? "";
  const now = new Date().toISOString();

  // Proposals use "accepted" status; contracts use "signed"
  const signedStatus = documentType === "proposal" ? "accepted" : "signed";
  const alreadySignedStatus = documentType === "proposal" ? "accepted" : "signed";

  const { error } = await db.from(table).update({
    signer_name:    signerName,
    signer_email:   signerEmail ?? null,
    signature_data: signatureData,
    signature_type: signatureType ?? "typed",
    signature_ip:   ip,
    signature_ua:   ua,
    signed_at:      now,
    status:         signedStatus,
    ...(hasFormColumns ? { form_answers: formCheck.answers } : {}),
  }).eq("id", documentId).neq("status", alreadySignedStatus);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Notify the document owner
  if (doc.user_id) {
    await db.from("notifications").insert({
      user_id:       doc.user_id,
      type:          `${documentType}_signed`,
      document_id:   documentId,
      document_type: documentType,
      title:         `🎉 ${signerName} signed your ${documentType}!`,
      message:       `Signed at ${new Date(now).toLocaleString()} · IP: ${ip}`,
    });

    const emailType = documentType === "contract" ? "contract_signed" : "proposal_signed";
    sendNotificationEmail(doc.user_id, emailType, {
      signerName, documentId, documentType, signedAt: now,
      ...(formCheck.answers ? { formAnswerRows: answerRows(doc.form_fields, formCheck.answers) } : {}),
    }).catch(console.error);

    const triggerType = documentType === "contract" ? "contract_signed" : "proposal_signed";
    executeAutomations(doc.user_id, triggerType, {
      signerName, documentId, documentType, signedAt: now, clientName: doc.client_name,
    }).catch(console.error);
  }

  await trackServer("document_signed", { type: String(documentType) });
  return NextResponse.json({ ok: true, signedAt: now });
}
