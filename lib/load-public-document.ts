import type { PublicDocumentResult, PublicDocumentType } from "@/lib/public-document";

export type LoadedDocument = PublicDocumentResult | { state: "not_found" } | { state: "failed" };

/** Browser side of /api/public-document. Never throws. */
export async function loadPublicDocument(type: PublicDocumentType, id: string, password?: string): Promise<LoadedDocument> {
  try {
    const res = await fetch("/api/public-document", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id, password }),
    });
    if (res.status === 404) return { state: "not_found" };
    return res.ok ? await res.json() as PublicDocumentResult : { state: "failed" };
  } catch {
    return { state: "failed" };
  }
}
