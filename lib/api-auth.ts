import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Verify the request is authenticated via cookie session or Bearer token.
 * Returns the user and a database client that acts as that user, or a 401 NextResponse.
 * Use the returned `db`, not createClient(): the mobile app sends a token and no cookie, so a
 * cookie client would see no rows.
 */
export async function requireAuth(req: NextRequest) {
  const supabase = await createClient();

  // Try cookie session first
  const { data: { user } } = await supabase.auth.getUser();
  if (user) return { user, db: supabase as SupabaseClient, error: null };

  // Fallback: Bearer token header
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    const token = auth.slice(7);
    const { createClient: createTokenClient } = await import("@supabase/supabase-js");
    // Anon key plus the user's own token: row-level security applies exactly as on the website.
    const db = createTokenClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    const { data } = await db.auth.getUser(token);
    if (data.user) return { user: data.user, db: db as SupabaseClient, error: null };
  }

  return {
    user: null,
    db: null,
    error: NextResponse.json({ error: "Unauthenticated" }, { status: 401 }),
  };
}
