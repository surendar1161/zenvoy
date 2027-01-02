const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://www.signtoship.com";

/** `footer` replaces the unsubscribe link in one-off emails to clients, who have no notification settings. */
function layout(content: string, unsubscribeUrl: string, footer?: string): string {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 20px">
<tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%">
  <tr><td style="padding:0 0 24px;text-align:center">
    <span style="font-weight:800;font-size:20px;color:#0ea5e9;letter-spacing:-0.3px">⚡ SignToShip</span>
  </td></tr>
  <tr><td style="background:#fff;border-radius:16px;border:1px solid #e2e8f0;padding:32px 28px">
    ${content}
  </td></tr>
  <tr><td style="padding:24px 0;text-align:center;color:#94a3b8;font-size:12px;line-height:1.6">
    <a href="${APP_URL}" style="color:#94a3b8">SignToShip</a> · Proposals, contracts and invoices in one place<br/>
    ${footer ?? `<a href="${unsubscribeUrl}" style="color:#94a3b8">Unsubscribe</a> from these notifications`}
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

/** Escape text typed by a client before it goes into email HTML. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Emails are built on the server, which has no idea of the reader's time zone, so say which one this is. */
function formatUtc(iso: string): string {
  return `${new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC`;
}

export interface EmailAnswerRow { label: string; value: string }

/** Client form answers (PRD 11) as an email table. Empty string when there are none. */
export function formAnswersBlock(rows: EmailAnswerRow[] | undefined): string {
  if (!rows || rows.length === 0) return "";
  const body = rows.map(r => `<tr>
      <td style="padding:6px 12px 6px 0;color:#64748b;font-size:13px;vertical-align:top;width:40%">${escapeHtml(r.label)}</td>
      <td style="padding:6px 0;color:#0f172a;font-size:13px;vertical-align:top">${escapeHtml(r.value).replace(/\r?\n/g, "<br/>")}</td>
    </tr>`).join("");
  return `<div style="margin:20px 0 0;padding:16px;border:1px solid #e2e8f0;border-radius:12px">
    <div style="font-weight:700;font-size:14px;color:#0f172a;margin:0 0 8px">Client details</div>
    <table cellpadding="0" cellspacing="0" style="width:100%">${body}</table>
  </div>`;
}

function btn(text: string, href: string): string {
  return `<table cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td>
    <a href="${href}" style="display:inline-block;padding:12px 28px;background:#0ea5e9;color:#fff;border-radius:10px;font-weight:700;font-size:14px;text-decoration:none">${text}</a>
  </td></tr></table>`;
}

export function proposalViewedEmail(data: { clientName: string; documentId: string; documentType: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `${data.clientName} viewed your ${data.documentType}`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">Your ${escapeHtml(data.documentType)} was viewed</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.clientName)}</strong> just opened your ${escapeHtml(data.documentType)}.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px">This is a great sign — they're reviewing your work. Consider following up if you don't hear back within 48 hours.</p>
      ${btn("View in Dashboard", `${APP_URL}/proposals`)}
    `, data.unsubscribeUrl),
  };
}

export function proposalSignedEmail(data: { signerName: string; documentId: string; documentType: string; signedAt: string; unsubscribeUrl: string; formAnswerRows?: EmailAnswerRow[] }): { subject: string; html: string } {
  return {
    subject: `${data.signerName} signed your ${data.documentType}!`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">Your ${escapeHtml(data.documentType)} was signed</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.signerName)}</strong> signed your ${escapeHtml(data.documentType)}.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0">Signed at ${formatUtc(data.signedAt)}</p>
      ${formAnswersBlock(data.formAnswerRows)}
      ${btn("View Document", `${APP_URL}/${data.documentType}/${data.documentId}`)}
    `, data.unsubscribeUrl),
  };
}

export function proposalAcceptedEmail(data: { acceptorName: string; documentId: string; documentType: string; unsubscribeUrl: string; formAnswerRows?: EmailAnswerRow[] }): { subject: string; html: string } {
  return {
    subject: `${data.acceptorName} accepted your ${data.documentType}!`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#10b981">Deal Accepted!</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.acceptorName)}</strong> accepted your ${escapeHtml(data.documentType)}. Congratulations!</p>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px">Time to send a contract and get the project started.</p>
      ${formAnswersBlock(data.formAnswerRows)}
      ${btn("View Details", `${APP_URL}/${data.documentType}/${data.documentId}`)}
    `, data.unsubscribeUrl),
  };
}

export function contractSignedEmail(data: { signerName: string; documentId: string; signedAt: string; unsubscribeUrl: string; formAnswerRows?: EmailAnswerRow[] }): { subject: string; html: string } {
  return {
    subject: `${data.signerName} signed your contract!`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">Contract Signed</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.signerName)}</strong> signed your contract.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0">Signed at ${formatUtc(data.signedAt)}</p>
      ${formAnswersBlock(data.formAnswerRows)}
      ${btn("View Contract", `${APP_URL}/contract/${data.documentId}`)}
    `, data.unsubscribeUrl),
  };
}

export function formSubmittedEmail(data: { formTitle: string; formId: string; respondentName: string; respondentEmail: string; formAnswerRows?: EmailAnswerRow[]; unsubscribeUrl: string }): { subject: string; html: string } {
  const who = escapeHtml(data.respondentName);
  const title = escapeHtml(data.formTitle);
  return {
    // Subjects are plain text, so they are not HTML-escaped; line breaks are removed.
    subject: `${data.respondentName} filled in "${data.formTitle}"`.replace(/[\r\n]+/g, " ").slice(0, 200),
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">New form response</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${who}</strong> filled in <strong>${title}</strong>.</p>
      ${data.respondentEmail ? `<p style="color:#94a3b8;font-size:13px;margin:0">${escapeHtml(data.respondentEmail)}</p>` : ""}
      ${formAnswersBlock(data.formAnswerRows)}
      ${btn("View responses", `${APP_URL}/forms/${encodeURIComponent(data.formId)}?tab=responses`)}
    `, data.unsubscribeUrl),
  };
}

export function paymentFailedEmail(data: { unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: "Payment failed — action required",
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#ef4444">Payment Failed</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 16px">We were unable to process your subscription payment. Please update your payment method to continue using SignToShip.</p>
      ${btn("Update Payment Method", `${APP_URL}/subscription`)}
    `, data.unsubscribeUrl),
  };
}

export function paymentReceivedEmail(data: { amount?: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: "Payment received — thank you!",
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#10b981">Payment Received</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 16px">Thank you! Your payment${data.amount ? ` of ${escapeHtml(data.amount)}` : ""} has been processed successfully.</p>
      ${btn("Go to Dashboard", `${APP_URL}/dashboard`)}
    `, data.unsubscribeUrl),
  };
}

export function proposalFollowUpEmail(data: { clientName: string; proposalTitle: string; daysSinceSent: number; documentId: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `Reminder: ${data.clientName} hasn't opened your proposal yet`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#f59e0b">Proposal Still Unopened</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px">Your proposal <strong>"${escapeHtml(data.proposalTitle)}"</strong> sent to <strong>${escapeHtml(data.clientName)}</strong> hasn't been opened yet.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px">It's been ${data.daysSinceSent} day${data.daysSinceSent !== 1 ? "s" : ""} since you sent it. A quick follow-up email to your client often helps.</p>
      ${btn("View Proposal", `${APP_URL}/proposals`)}
      <p style="color:#94a3b8;font-size:12px;margin:16px 0 0">💡 <strong>Tip:</strong> Resend the proposal with a brief personal message — "Just checking in" works well.</p>
    `, data.unsubscribeUrl),
  };
}

export function invoiceOverdueEmail(data: { clientName: string; invoiceNumber: string; amount: string; daysPastDue: number; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `Invoice ${data.invoiceNumber} is overdue (${data.daysPastDue} days)`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#f59e0b">Invoice Overdue</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px">Invoice <strong>${escapeHtml(data.invoiceNumber)}</strong> for <strong>${escapeHtml(data.clientName)}</strong> is ${data.daysPastDue} days past due.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px">Amount: ${escapeHtml(data.amount)}</p>
      ${btn("View Invoice", `${APP_URL}/invoices`)}
    `, data.unsubscribeUrl),
  };
}

/** To the owner: the daily job created the next invoice in a recurring series. The client is not emailed. */
export function recurringInvoiceEmail(data: { invoiceNumber: string; amount: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `Recurring invoice ${data.invoiceNumber} is ready`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">Recurring invoice created</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px">Invoice <strong>${escapeHtml(data.invoiceNumber)}</strong> for <strong>${escapeHtml(data.amount)}</strong> was created from your recurring invoice.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px">We haven't emailed it to your client. Check it, then share it with them.</p>
      ${btn("View Invoices", `${APP_URL}/invoices`)}
    `, data.unsubscribeUrl),
  };
}

// ── Portal notification emails ──────────────────────────────────────

export function portalFileUploadedEmail(data: { clientName: string; fileName: string; portalTitle: string; portalId: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `${data.clientName} uploaded a file to "${data.portalTitle}"`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">New File from Client</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.clientName)}</strong> uploaded <strong>${escapeHtml(data.fileName)}</strong> to the portal <strong>${escapeHtml(data.portalTitle)}</strong>.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px">Review the file and approve or request revisions.</p>
      ${btn("View Portal", `${APP_URL}/portals/${data.portalId}`)}
    `, data.unsubscribeUrl),
  };
}

export function portalMessageReceivedEmail(data: { clientName: string; messagePreview: string; portalTitle: string; portalId: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `New message from ${data.clientName}`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">New Portal Message</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.clientName)}</strong> sent a message in <strong>${escapeHtml(data.portalTitle)}</strong>:</p>
      <div style="background:#f1f5f9;border-radius:10px;padding:12px 16px;margin:12px 0;color:#334155;font-size:14px;line-height:1.5">${escapeHtml(data.messagePreview)}</div>
      ${btn("Reply in Portal", `${APP_URL}/portals/${data.portalId}`)}
    `, data.unsubscribeUrl),
  };
}

export function clientFileSharedEmail(data: { freelancerName: string; fileName: string; portalToken: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `${data.freelancerName} shared a file with you`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">New File Shared</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.freelancerName)}</strong> shared <strong>${escapeHtml(data.fileName)}</strong> with you.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px">View and download the file in your portal.</p>
      ${btn("View in Portal", `${APP_URL}/portal/${data.portalToken}`)}
    `, data.unsubscribeUrl),
  };
}

export function clientMessageReceivedEmail(data: { freelancerName: string; messagePreview: string; portalToken: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `New message from ${data.freelancerName}`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">You Have a New Message</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.freelancerName)}</strong> sent you a message:</p>
      <div style="background:#f1f5f9;border-radius:10px;padding:12px 16px;margin:12px 0;color:#334155;font-size:14px;line-height:1.5">${escapeHtml(data.messagePreview)}</div>
      ${btn("Reply in Portal", `${APP_URL}/portal/${data.portalToken}`)}
    `, data.unsubscribeUrl),
  };
}

export function testEmail(data: { unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: "SignToShip email test — you're all set!",
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">Email notifications work</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px">This is a test email from SignToShip. If you're reading this, proposal views, signatures, and follow-up reminders can reach your inbox.</p>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 16px">You can customize which events send email in Settings → Notifications.</p>
      ${btn("Open Dashboard", `${APP_URL}/dashboard`)}
    `, data.unsubscribeUrl),
  };
}

export function clientInvoiceSentEmail(data: { freelancerName: string; invoiceTitle: string; amount: string; portalToken: string; unsubscribeUrl: string }): { subject: string; html: string } {
  return {
    subject: `New invoice from ${data.freelancerName}`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">New Invoice</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.freelancerName)}</strong> sent you a new invoice: <strong>${escapeHtml(data.invoiceTitle)}</strong></p>
      <p style="color:#0f172a;font-size:18px;font-weight:700;margin:8px 0 16px">${escapeHtml(data.amount)}</p>
      ${btn("View & Pay", `${APP_URL}/portal/${data.portalToken}`)}
    `, data.unsubscribeUrl),
  };
}

/** To the freelancer: a client booked a call through their booking link. */
export function callBookedEmail(data: { clientName: string; when: string | null; platform: string; unsubscribeUrl: string }): { subject: string; html: string } {
  const detail = data.when
    ? `They said it is on <strong>${escapeHtml(data.when)}</strong>. Check your ${escapeHtml(data.platform)} page to confirm.`
    : `Check your ${escapeHtml(data.platform)} page for the time, then add it to the booking.`;
  return {
    subject: `${data.clientName} booked a call with you`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">New call booked</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px"><strong>${escapeHtml(data.clientName)}</strong> booked a call with you. ${detail}</p>
      ${btn("View Bookings", `${APP_URL}/bookings`)}
    `, data.unsubscribeUrl),
  };
}

/** To the client: a meeting was scheduled, changed or cancelled. */
export function clientBookingEmail(data: {
  kind: "invite" | "update" | "cancel"; freelancerName: string; title: string; when: string;
  durationMinutes: number; meetingLink: string | null;
}): { subject: string; html: string } {
  const name = escapeHtml(data.freelancerName);
  const text = {
    invite: { subject: "Meeting scheduled", heading: "Your meeting is scheduled", line: `${name} scheduled a meeting with you.` },
    update: { subject: "Meeting updated", heading: "Your meeting has changed", line: `${name} updated your meeting. Here are the new details.` },
    cancel: { subject: "Meeting cancelled", heading: "Your meeting is cancelled", line: `${name} cancelled this meeting.` },
  }[data.kind];
  const cancelled = data.kind === "cancel";
  return {
    subject: `${text.subject}: ${data.title}`,
    html: layout(`
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a">${text.heading}</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 16px">${text.line}</p>
      <div style="padding:16px;border:1px solid #e2e8f0;border-radius:12px;color:#0f172a;font-size:14px;line-height:1.7${cancelled ? ";text-decoration:line-through" : ""}">
        <strong>${escapeHtml(data.title)}</strong><br/>${escapeHtml(data.when)}<br/>${data.durationMinutes} minutes
      </div>
      ${!cancelled && data.meetingLink ? btn("Join meeting", escapeHtml(data.meetingLink)) : ""}
      <p style="color:#94a3b8;font-size:13px;margin:16px 0 0">Need to change something? Reply to this email.</p>
    `, "", `You received this because ${name} has a meeting with you.`),
  };
}
