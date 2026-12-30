import type { SupabaseClient, User } from "@supabase/supabase-js";
import { sendBookingEmail } from "@/lib/email";
import { bookingEmails, type BookingRow } from "@/lib/booking-invite";

/** Most booking emails one account can send in 24 hours, so the feature can't be used for spam. */
export const BOOKING_EMAILS_PER_DAY = 50;

export type ClientEmailResult = { sent: number; failed: number; error?: string };

/**
 * Email the client about a booking change. Never throws: the booking is already saved, so a mail
 * problem is reported back to the screen instead of failing the save.
 */
export async function notifyBookingClient(
  db: SupabaseClient, user: User, before: BookingRow | null, after: BookingRow | null,
): Promise<ClientEmailResult> {
  const result: ClientEmailResult = { sent: 0, failed: 0 };
  try {
    const emails = bookingEmails(before, after);
    if (!emails.length) return result;

    const [{ count, error: countError }, { data: profile }] = await Promise.all([
      db.from("notifications").select("id", { count: "exact", head: true })
        .eq("user_id", user.id).eq("type", "booking_email_sent")
        .gte("created_at", new Date(Date.now() - 86_400_000).toISOString()),
      db.from("profiles").select("full_name, freelancer_email").eq("id", user.id).maybeSingle(),
    ]);
    if (countError || (count ?? 0) + emails.length > BOOKING_EMAILS_PER_DAY) {
      return { sent: 0, failed: emails.length, error: countError ? "Could not check the daily email limit." : "You've reached today's limit for booking emails." };
    }

    const organizer = { name: profile?.full_name || "Your contact", email: profile?.freelancer_email || user.email || "" };
    for (const email of emails) {
      const sent = await sendBookingEmail(email, organizer);
      if (!sent.ok) {
        result.failed++;
        result.error = sent.error;
        continue;
      }
      result.sent++;
      const what = { invite: "Invite", update: "Update", cancel: "Cancellation" }[email.kind];
      await db.from("notifications").insert({
        user_id: user.id, type: "booking_email_sent", document_id: email.booking.id, document_type: "booking",
        title: `📅 ${what} emailed to ${email.booking.client_name || email.to}`, message: email.booking.title, read: true,
      });
    }
  } catch (err) {
    console.error("[bookings] client email failed:", err);
    result.failed++;
    result.error = "The email could not be sent.";
  }
  return result;
}
