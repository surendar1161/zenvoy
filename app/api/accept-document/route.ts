import { trackServer } from "@/lib/analytics-server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabase } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { sendNotificationEmail } from "@/lib/email";
import { executeAutomations } from "@/lib/automations/engine";
import { answerRows, checkSubmittedAnswers } from "@/lib/form-fields";

// Reads the form definition even when the visitor has no session (service role when set).
function getReader() {
  return createSupabase(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

export async function POST(req: NextRequest) {
  const { documentId, documentType, acceptorName, acceptorEmail, formAnswers } = await req.json();
  if (!documentId) return NextResponse.json({ error: "Missing documentId" }, { status: 400 });

  const supabase = await createClient();
  const now = new Date().toISOString();
  const table = documentType === "contract" ? "contracts" : "proposals";

  // Client form fields (PRD 11): "Accept without signing" must not skip required answers.
  const { data: formDoc } = await getReader().from(table).select("*").eq("id", documentId).maybeSingle();
  const hasFormColumns = !!formDoc && Object.prototype.hasOwnProperty.call(formDoc, "form_fields");
  const formCheck = checkSubmittedAnswers(hasFormColumns ? formDoc!.form_fields : [], formAnswers);
  if (!formCheck.ok) {
    return NextResponse.json({ error: formCheck.message, fieldErrors: formCheck.errors }, { status: 400 });
  }

  await supabase.from(table).update({
    accepted_at: now,
    status: "accepted",
    signer_name: acceptorName ?? null,
    signer_email: acceptorEmail ?? null,
    ...(hasFormColumns ? { form_answers: formCheck.answers } : {}),
  }).eq("id", documentId);

  const { data: doc } = await supabase
    .from(table).select("user_id, client_name").eq("id", documentId).maybeSingle();

  if (doc?.user_id) {
    await supabase.from("notifications").insert({
      user_id: doc.user_id,
      type: `${documentType}_accepted`,
      document_id: documentId,
      document_type: documentType,
      title: `✅ ${acceptorName ?? doc.client_name ?? "Client"} accepted your ${documentType}!`,
      message: `Accepted at ${new Date(now).toLocaleString()}`,
    });

    sendNotificationEmail(doc.user_id, "proposal_accepted", {
      acceptorName: acceptorName ?? doc.client_name ?? "Client",
      documentId, documentType,
      ...(formCheck.answers ? { formAnswerRows: answerRows(formDoc!.form_fields, formCheck.answers) } : {}),
    }).catch(console.error);

    executeAutomations(doc.user_id, "proposal_accepted", {
      acceptorName: acceptorName ?? doc.client_name ?? "Client",
      clientName: doc.client_name ?? "Client",
      documentId, documentType,
    }).catch(console.error);
  }

  await trackServer("proposal_accepted", { type: String(documentType) });
  return NextResponse.json({ ok: true, acceptedAt: now });
}
