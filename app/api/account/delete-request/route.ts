import { NextRequest, NextResponse } from "next/server";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { requireAuth } from "@/lib/api-auth";
import { sendAccountDeletionRequestEmail } from "@/lib/email";

/**
 * POST /api/account/delete-request
 *
 * Records that the signed-in user asked for their account and data to be deleted.
 * Deletion itself is completed by the owner within the period stated on /delete-account,
 * because an active paid subscription must be cancelled and signed contracts and payment
 * records may need to be kept (see the privacy policy). The request is stored on the auth
 * user's metadata through the service-role key; if that key is missing the route fails
 * loudly instead of pretending the request was saved.
 */
export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json(
      { error: "Deletion requests are temporarily unavailable. Please email surendar@dealpilot.co.in from your account email." },
      { status: 503 },
    );
  }

  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const existing = (user.user_metadata ?? {}) as Record<string, unknown>;
  const alreadyAt = typeof existing.deletion_requested_at === "string" ? existing.deletion_requested_at : null;
  const requestedAt = alreadyAt ?? new Date().toISOString();

  if (!alreadyAt) {
    const { error: updateError } = await admin.auth.admin.updateUserById(user.id, {
      user_metadata: { ...existing, deletion_requested_at: requestedAt },
    });
    if (updateError) {
      console.error("[account] failed to record deletion request:", updateError.message);
      return NextResponse.json({ error: "Could not record your request. Please try again or email us." }, { status: 500 });
    }
    // Best effort: tell the owner. The stored request above is the source of truth.
    await sendAccountDeletionRequestEmail(user.id, user.email ?? "unknown");
  }

  return NextResponse.json({ ok: true, requestedAt, alreadyRequested: !!alreadyAt });
}
