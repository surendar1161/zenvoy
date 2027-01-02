import { createClient } from "@supabase/supabase-js";
import * as templates from "./email-templates";
import { buildIcs, type BookingEmail } from "./booking-invite";
import { formatMeetingTime } from "./scheduling";
import { UNSUBSCRIBE_TYPES } from "./unsubscribe-types";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://www.signtoship.com";

function getAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

type ResendExtras = { reply_to?: string; attachments?: { filename: string; content: string; content_type: string }[] };

async function sendViaResend(to: string, from: string, subject: string, html: string, extras: ResendExtras = {}): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "Email delivery is not configured on this server." };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    // Names typed by clients end up in subjects; a line break there is rejected or could add headers.
    body: JSON.stringify({ from, to: [to], subject: subject.replace(/[\r\n]+/g, " ").slice(0, 200), html, ...extras }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    return { ok: false, error: body || `Email provider returned ${res.status}` };
  }
  return { ok: true };
}

export function isEmailDeliveryConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

export function getEmailFromAddress(): string {
  return process.env.RESEND_FROM_EMAIL || "notifications@signtoship.com";
}

type NotificationType =
  | "proposal_viewed" | "proposal_signed" | "proposal_accepted" | "proposal_declined"
  | "proposal_follow_up"
  | "contract_signed"
  | "invoice_sent" | "invoice_paid" | "invoice_overdue"
  | "payment_received" | "payment_failed"
  | "portal_file_uploaded" | "portal_message_received"
  | "form_submitted" | "call_booked";

/** Wait this long before emailing again about the same document. */
const QUIET_MINUTES: Partial<Record<NotificationType, number>> = { proposal_viewed: 60, portal_message_received: 10 };

async function getOrCreatePreferences(userId: string) {
  const db = getAdmin();
  const { data } = await db.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle();
  if (data) return data;

  const { data: created } = await db.from("notification_preferences")
    .insert({ user_id: userId })
    .select("*")
    .single();
  return created;
}

function isTypeEnabled(prefs: Record<string, unknown>, type: NotificationType): boolean {
  if (prefs.email_enabled === false) return false;
  const key = type as string;
  return prefs[key] !== false;
}

export async function sendNotificationEmail(
  userId: string,
  type: NotificationType,
  data: Record<string, unknown>,
): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;

  const db = getAdmin();
  // Document pages store "contract_viewed"; the email type is shared with proposals.
  const notificationType = type === "proposal_viewed" && data.documentType === "contract" ? "contract_viewed" : type;

  try {
    const prefs = await getOrCreatePreferences(userId);
    if (!prefs || !isTypeEnabled(prefs, type)) return;

    // Skip if one was just sent for this document, so refreshes or a burst of messages are one email.
    const quietMinutes = QUIET_MINUTES[type];
    if (quietMinutes && data.documentId) {
      const since = new Date(Date.now() - quietMinutes * 60_000).toISOString();
      const { count } = await db.from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("type", notificationType)
        .eq("document_id", data.documentId as string)
        .eq("email_sent", true)
        .gte("created_at", since);
      if ((count ?? 0) > 0) return;
    }

    // Get user email
    const { data: userData } = await db.auth.admin.getUserById(userId);
    const email = userData?.user?.email;
    if (!email) return;

    // Types without their own setting can only be turned off with all emails.
    const unsubscribeType = (UNSUBSCRIBE_TYPES as readonly string[]).includes(type) ? type : "all";
    const unsubscribeUrl = `${APP_URL}/api/unsubscribe?token=${prefs.unsubscribe_token}&type=${unsubscribeType}`;

    let emailContent: { subject: string; html: string } | null = null;

    switch (type) {
      case "proposal_viewed":
        emailContent = templates.proposalViewedEmail({
          clientName: (data.clientName as string) ?? "Someone",
          documentId: data.documentId as string,
          documentType: (data.documentType as string) ?? "proposal",
          unsubscribeUrl,
        });
        break;
      case "proposal_signed":
        emailContent = templates.proposalSignedEmail({
          signerName: (data.signerName as string) ?? "Client",
          documentId: data.documentId as string,
          documentType: (data.documentType as string) ?? "proposal",
          signedAt: (data.signedAt as string) ?? new Date().toISOString(),
          unsubscribeUrl,
          formAnswerRows: data.formAnswerRows as templates.EmailAnswerRow[] | undefined,
        });
        break;
      case "proposal_accepted":
        emailContent = templates.proposalAcceptedEmail({
          acceptorName: (data.acceptorName as string) ?? "Client",
          documentId: data.documentId as string,
          documentType: (data.documentType as string) ?? "proposal",
          unsubscribeUrl,
          formAnswerRows: data.formAnswerRows as templates.EmailAnswerRow[] | undefined,
        });
        break;
      case "contract_signed":
        emailContent = templates.contractSignedEmail({
          signerName: (data.signerName as string) ?? "Client",
          documentId: data.documentId as string,
          signedAt: (data.signedAt as string) ?? new Date().toISOString(),
          unsubscribeUrl,
          formAnswerRows: data.formAnswerRows as templates.EmailAnswerRow[] | undefined,
        });
        break;
      case "payment_failed":
        emailContent = templates.paymentFailedEmail({ unsubscribeUrl });
        break;
      case "payment_received":
        emailContent = templates.paymentReceivedEmail({
          amount: data.amount as string | undefined,
          unsubscribeUrl,
        });
        break;
      case "proposal_follow_up":
        emailContent = templates.proposalFollowUpEmail({
          clientName: (data.clientName as string) ?? "your client",
          proposalTitle: (data.proposalTitle as string) ?? "Untitled Proposal",
          daysSinceSent: (data.daysSinceSent as number) ?? 0,
          documentId: data.documentId as string,
          unsubscribeUrl,
        });
        break;
      case "invoice_sent":
        emailContent = templates.recurringInvoiceEmail({
          invoiceNumber: (data.invoiceNumber as string) ?? "",
          amount: (data.amount as string) ?? "",
          unsubscribeUrl,
        });
        break;
      case "invoice_overdue":
        emailContent = templates.invoiceOverdueEmail({
          clientName: (data.clientName as string) ?? "Client",
          invoiceNumber: (data.invoiceNumber as string) ?? "",
          amount: (data.amount as string) ?? "$0",
          daysPastDue: (data.daysPastDue as number) ?? 0,
          unsubscribeUrl,
        });
        break;
      case "portal_file_uploaded":
        emailContent = templates.portalFileUploadedEmail({
          clientName: (data.clientName as string) ?? "Client",
          fileName: (data.fileName as string) ?? "file",
          portalTitle: (data.portalTitle as string) ?? "Portal",
          portalId: (data.portalId as string) ?? "",
          unsubscribeUrl,
        });
        break;
      case "form_submitted":
        emailContent = templates.formSubmittedEmail({
          formTitle: (data.formTitle as string) ?? "your form",
          formId: (data.formId as string) ?? "",
          respondentName: (data.respondentName as string) ?? "Someone",
          respondentEmail: (data.respondentEmail as string) ?? "",
          formAnswerRows: data.formAnswerRows as templates.EmailAnswerRow[] | undefined,
          unsubscribeUrl,
        });
        break;
      case "call_booked":
        emailContent = templates.callBookedEmail({
          clientName: (data.clientName as string) ?? "A client",
          when: (data.when as string | null) ?? null,
          platform: (data.platform as string) ?? "booking page",
          unsubscribeUrl,
        });
        break;
      case "portal_message_received":
        emailContent = templates.portalMessageReceivedEmail({
          clientName: (data.clientName as string) ?? "Client",
          messagePreview: (data.messagePreview as string) ?? "",
          portalTitle: (data.portalTitle as string) ?? "Portal",
          portalId: (data.portalId as string) ?? "",
          unsubscribeUrl,
        });
        break;
      default:
        return;
    }

    if (!emailContent) return;

    const fromEmail = getEmailFromAddress();

    const result = await sendViaResend(email, `SignToShip <${fromEmail}>`, emailContent.subject, emailContent.html);
    if (!result.ok) {
      console.error(`[email] Resend failed for ${type}:`, result.error);
      return;
    }

    // Mark the most recent notification as emailed
    if (data.documentId) {
      const { data: latest } = await db.from("notifications")
        .select("id")
        .eq("user_id", userId)
        .eq("type", notificationType)
        .eq("document_id", data.documentId as string)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (latest) await db.from("notifications").update({ email_sent: true }).eq("id", latest.id);
    }
  } catch (err) {
    console.error(`[email] Failed to send ${type} notification to user ${userId}:`, err);
  }
}

export async function sendPortalClientEmail(
  clientEmail: string,
  event: string,
  data: Record<string, string>,
): Promise<void> {
  if (!process.env.RESEND_API_KEY || !clientEmail) return;

  try {
    // Clients have no account. Their portal token, which this email already links to, identifies them.
    const unsubscribeUrl = `${APP_URL}/api/unsubscribe?portal=${encodeURIComponent(data.portalToken ?? "")}`;

    let emailContent: { subject: string; html: string } | null = null;

    switch (event) {
      case "freelancer_file_uploaded":
        emailContent = templates.clientFileSharedEmail({
          freelancerName: data.freelancerName ?? "Your team",
          fileName: data.fileName ?? "file",
          portalToken: data.portalToken ?? "",
          unsubscribeUrl,
        });
        break;
      case "freelancer_message":
        emailContent = templates.clientMessageReceivedEmail({
          freelancerName: data.freelancerName ?? "Your team",
          messagePreview: data.messagePreview ?? "",
          portalToken: data.portalToken ?? "",
          unsubscribeUrl,
        });
        break;
      case "invoice_sent":
        emailContent = templates.clientInvoiceSentEmail({
          freelancerName: data.freelancerName ?? "Your team",
          invoiceTitle: data.invoiceTitle ?? "Invoice",
          amount: data.amount ?? "",
          portalToken: data.portalToken ?? "",
          unsubscribeUrl,
        });
        break;
      default:
        return;
    }

    if (!emailContent) return;

    const fromEmail = getEmailFromAddress();
    const result = await sendViaResend(clientEmail, `SignToShip <${fromEmail}>`, emailContent.subject, emailContent.html);
    if (!result.ok) {
      console.error(`[email] Resend failed for portal ${event}:`, result.error);
    }
  } catch (err) {
    console.error(`[email] Failed to send portal email to ${clientEmail}:`, err);
  }
}

/** Tell a client about a scheduled, changed or cancelled meeting, with a calendar file attached. */
export async function sendBookingEmail(
  { kind, to, booking }: BookingEmail,
  organizer: { name: string; email: string },
): Promise<{ ok: boolean; error?: string }> {
  if (!isEmailDeliveryConfigured()) return { ok: false, error: "Email delivery is not configured on this server." };
  try {
    const { subject, html } = templates.clientBookingEmail({
      kind,
      freelancerName: organizer.name,
      title: booking.title,
      when: formatMeetingTime(booking.scheduled_at!, booking.timezone),
      durationMinutes: booking.duration_minutes ?? 30,
      meetingLink: booking.meeting_link,
    });
    const fromEmail = getEmailFromAddress();
    const sender = { name: organizer.name, email: organizer.email || fromEmail };
    const result = await sendViaResend(to, `SignToShip <${fromEmail}>`, subject, html, {
      ...(organizer.email ? { reply_to: organizer.email } : {}),
      attachments: [{
        filename: "meeting.ics",
        content: Buffer.from(buildIcs(kind, booking, sender, to)).toString("base64"),
        content_type: `text/calendar; charset=utf-8; method=${kind === "cancel" ? "CANCEL" : "REQUEST"}`,
      }],
    });
    if (!result.ok) console.error(`[email] booking ${kind} failed:`, result.error);
    return result.ok ? result : { ok: false, error: "The email could not be sent." };
  } catch (err) {
    console.error(`[email] booking ${kind} failed:`, err);
    return { ok: false, error: "The email could not be sent." };
  }
}

export async function sendTestNotificationEmail(
  userId: string,
  email: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isEmailDeliveryConfigured()) {
    return { ok: false, error: "Email delivery is not configured on this server." };
  }

  try {
    const prefs = await getOrCreatePreferences(userId);
    const unsubscribeUrl = `${APP_URL}/api/unsubscribe?token=${prefs?.unsubscribe_token ?? ""}&type=all`;
    const emailContent = templates.testEmail({ unsubscribeUrl });
    const fromEmail = getEmailFromAddress();
    return await sendViaResend(email, `SignToShip <${fromEmail}>`, emailContent.subject, emailContent.html);
  } catch (err) {
    console.error(`[email] Failed to send test email to ${email}:`, err);
    return { ok: false, error: "Failed to send test email." };
  }
}

const OWNER_NOTIFY_EMAIL = "surendar@signtoship.com";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Tells the owner a user asked for account deletion. Best effort: never throws, and the
 * request is already stored on the auth user, so a missing email provider loses nothing.
 */
export async function sendAccountDeletionRequestEmail(userId: string, userEmail: string): Promise<void> {
  if (!isEmailDeliveryConfigured()) return;
  try {
    const html = `<p>A SignToShip user asked to delete their account.</p><p>User id: ${escapeHtml(userId)}<br/>Email: ${escapeHtml(userEmail)}</p><p>The request is stored in the user's metadata as <code>deletion_requested_at</code>. Cancel any paid subscription first, then delete the user.</p>`;
    const result = await sendViaResend(OWNER_NOTIFY_EMAIL, `SignToShip <${getEmailFromAddress()}>`, "Account deletion request", html);
    if (!result.ok) console.error("[email] deletion request notice failed:", result.error);
  } catch (err) {
    console.error("[email] deletion request notice failed:", err);
  }
}

/**
 * Sends the free proposal pack link to someone who left their email in the lead
 * magnet. Best effort: returns false (never throws) when email is not configured
 * or the provider refuses, because the page already shows the pack instantly.
 */
export async function sendLeadMagnetEmail(to: string, name: string | null, packUrl: string): Promise<boolean> {
  if (!isEmailDeliveryConfigured()) return false;
  try {
    const hello = name ? `Hi ${escapeHtml(name)},` : "Hi,";
    const html = `<p>${hello}</p><p>Here is your client proposal pack: 5 proposal templates for agencies and service teams, a 12-point check before you send, a pricing worksheet and 5 follow-up emails.</p><p><a href="${escapeHtml(packUrl)}">Open your proposal pack</a></p><p>When you are ready to send one as a proposal your client can sign and pay, you can do it in SignToShip for free.</p><p>The SignToShip team</p>`;
    const result = await sendViaResend(to, `SignToShip <${getEmailFromAddress()}>`, "Your client proposal pack", html);
    if (!result.ok) console.error("[email] lead magnet email failed:", result.error);
    return result.ok;
  } catch (err) {
    console.error("[email] lead magnet email failed:", err);
    return false;
  }
}
