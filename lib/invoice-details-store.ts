import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanInvoiceDetails, type InvoiceDetails } from "@/lib/invoice-payments";

/** Saved phone, address and bank details of one user. Null when none are saved or on error. */
export async function loadInvoiceDetails(db: SupabaseClient, userId: string): Promise<InvoiceDetails | null> {
  const { data, error } = await db.from("profiles").select("invoice_details").eq("id", userId).maybeSingle();
  if (error) {
    console.error("[invoice-details] load failed:", error.message);
    return null;
  }
  return cleanInvoiceDetails(data?.invoice_details);
}

/** Saves the details and returns the error text, or null on success. */
export async function saveInvoiceDetails(db: SupabaseClient, userId: string, raw: unknown): Promise<string | null> {
  const { error } = await db.from("profiles").upsert({ id: userId, invoice_details: cleanInvoiceDetails(raw) });
  return error?.message ?? null;
}
