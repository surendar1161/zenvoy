/**
 * Advance payments and bank details on invoices.
 *
 * Pure functions, shared by the invoice pages, the PDF, the crons and Settings.
 * The columns come from supabase/update-36-invoice-advance-bank-details.sql.
 */

export interface InvoiceDetails {
  phone: string;
  address: string;
  account_name: string;
  bank_name: string;
  account_number: string;
  bank_code: string;
  upi_id: string;
}

/** Longest value kept for each field; also the list of known fields. */
export const DETAIL_LIMITS: Readonly<Record<keyof InvoiceDetails, number>> = {
  phone: 40, address: 300, account_name: 120, bank_name: 120,
  account_number: 40, bank_code: 20, upi_id: 100,
};

/** Turns stored or typed data into clean details, or null when every field is empty. */
export function cleanInvoiceDetails(raw: unknown): InvoiceDetails | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  const out = {} as InvoiceDetails;
  for (const key of Object.keys(DETAIL_LIMITS) as (keyof InvoiceDetails)[]) {
    const value = src[key];
    out[key] = typeof value === "string" ? value.trim().slice(0, DETAIL_LIMITS[key]) : "";
  }
  out.bank_code = out.bank_code.replace(/\s+/g, "").toUpperCase();
  return Object.values(out).some(Boolean) ? out : null;
}

/** A UPI ID looks like name@bank. Empty is allowed because the field is optional. */
export function isValidUpiId(value: string): boolean {
  const v = value.trim();
  return v === "" || /^[A-Za-z0-9._-]{2,}@[A-Za-z][A-Za-z0-9.-]+$/.test(v);
}

/** Label and value pairs for the "Payment details" block; empty fields are left out. */
export function paymentDetailRows(raw: unknown): { label: string; value: string }[] {
  const d = cleanInvoiceDetails(raw);
  if (!d) return [];
  const codeLabel = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(d.bank_code) ? "IFSC code" : "Bank code";
  return [
    { label: "Account name", value: d.account_name },
    { label: "Bank name", value: d.bank_name },
    { label: "Account number", value: d.account_number },
    { label: codeLabel, value: d.bank_code },
    { label: "UPI ID", value: d.upi_id },
  ].filter(r => r.value);
}

/** Rounds to two decimals, as the database stores money. */
export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

interface PayableInvoice { total: number; status: string; amount_paid?: number | null }

/** Advance received. Reads as 0 on a database without update-36. */
export function advancePaid(inv: PayableInvoice): number {
  return roundMoney(Math.max(0, Number(inv.amount_paid ?? 0)));
}

/** What the client still owes. A paid invoice owes nothing, whatever advance was recorded. */
export function balanceDue(inv: PayableInvoice): number {
  if (inv.status === "paid") return 0;
  return Math.max(0, roundMoney(Number(inv.total) - advancePaid(inv)));
}

/** Money received: the full total once paid, otherwise the advance. */
export function amountCollected(inv: PayableInvoice): number {
  if (inv.status === "cancelled") return 0;
  return inv.status === "paid" ? Number(inv.total) : advancePaid(inv);
}

/** Error text when an advance cannot be saved, or null when it is fine. */
export function advanceError(amount: number, total: number): string | null {
  if (!Number.isFinite(amount) || amount < 0) return "Enter an amount of zero or more.";
  if (roundMoney(amount) > roundMoney(total)) return "The advance cannot be more than the invoice total.";
  return null;
}
