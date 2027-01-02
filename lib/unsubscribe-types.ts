/**
 * Email types a person can turn off on their own. Each name is a column in notification_preferences,
 * and "all" is the master switch. An email whose type is not here must link to "all".
 */
export const UNSUBSCRIBE_TYPES = [
  "all", "proposal_viewed", "proposal_signed", "proposal_accepted", "proposal_declined", "proposal_follow_up",
  "contract_signed", "invoice_sent", "invoice_paid", "invoice_overdue",
  "payment_received", "payment_failed",
  "portal_file_uploaded", "portal_message_received",
] as const;
