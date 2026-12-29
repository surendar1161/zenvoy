import { NextRequest, NextResponse } from "next/server";
import { getPortalAdminClient } from "@/lib/portal-server";
import { isDocumentId, isPublicDocumentType, PUBLIC_TABLES, toPublicDocument } from "@/lib/public-document";

/**
 * One proposal or contract, for whoever holds its link. See lib/public-document.ts.
 * POST, so that a view password never ends up in a URL or a log.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { type?: unknown; id?: unknown; password?: unknown } | null;
  if (!body || !isPublicDocumentType(body.type) || !isDocumentId(body.id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const db = getPortalAdminClient();
  if (!db) {
    console.error("[public-document] the server admin client is not configured; client links cannot load");
    return NextResponse.json({ error: "Service is not configured" }, { status: 503 });
  }

  const { data, error } = await db.from(PUBLIC_TABLES[body.type]).select("*").eq("id", body.id).maybeSingle();
  if (error) {
    console.error("[public-document] query failed:", error.message);
    return NextResponse.json({ error: "Could not load this document" }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(toPublicDocument(body.type, data, body.password), { headers: { "Cache-Control": "no-store" } });
}
