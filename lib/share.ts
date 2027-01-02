/**
 * Share links. WhatsApp sharing uses the public wa.me deep link: nothing is sent from our server,
 * there is no WhatsApp Business API, template or consent flow, and no extra data is stored.
 */

const MAX_TEXT = 1500;

/** Keeps digits only and returns a number usable in wa.me (country code included), or null. */
export function normalizeWhatsAppNumber(input: string | null | undefined): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, "");
  // E.164 allows at most 15 digits; fewer than 8 cannot include a country code and a subscriber number.
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/**
 * Builds a wa.me link. Without a number WhatsApp opens its contact picker, which is what we want
 * when the client's number is not stored. The text is truncated to keep the URL a sensible length.
 */
export function buildWhatsAppUrl(message: string, phone?: string | null): string {
  const text = message.length > MAX_TEXT ? `${message.slice(0, MAX_TEXT - 1)}…` : message;
  const number = normalizeWhatsAppNumber(phone);
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
}

/** Default message for sharing a proposal link. */
export function proposalShareMessage(input: { clientName?: string | null; link: string; senderName?: string | null }): string {
  const greeting = input.clientName ? `Hi ${input.clientName.trim()},` : "Hi,";
  const sign = input.senderName ? `\n\n${input.senderName.trim()}` : "";
  return `${greeting}\n\nHere is the proposal we discussed. You can read it and sign online: ${input.link}${sign}`;
}

/** Default message for sharing an invoice or payment link. */
export function invoiceShareMessage(input: { clientName?: string | null; invoiceNumber?: string | null; amount?: string | null; link: string }): string {
  const greeting = input.clientName ? `Hi ${input.clientName.trim()},` : "Hi,";
  const what = [input.invoiceNumber && `invoice ${input.invoiceNumber}`, input.amount && `for ${input.amount}`].filter(Boolean).join(" ") || "your invoice";
  return `${greeting}\n\nHere is ${what}. You can pay online: ${input.link}`;
}
