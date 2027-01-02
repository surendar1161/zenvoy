/**
 * Server-only database access for the affiliate program. Writes need the service role because
 * users may only read their own affiliate rows (supabase/update-33-affiliate-program.sql).
 * Returns null when the key is missing, so routes can fail closed with 503.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function getServiceDb(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const NOT_READY = { error: "The affiliate program is not available yet." } as const;
