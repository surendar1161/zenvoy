import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { isValidPortalToken } from "@/lib/portal-server";
import { UNSUBSCRIBE_TYPES } from "@/lib/unsubscribe-types";

function getAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

const FAILED = "We couldn't unsubscribe you just now. Please try the link again later.";

function page(message: string, type: "success" | "error", status: number, settingsLink = true) {
  return new NextResponse(html(message, type, settingsLink), { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

/** A client turning off emails about one portal. They have no account, so the portal token identifies them. */
async function unsubscribePortalClient(token: string) {
  if (!isValidPortalToken(token)) return page("Invalid unsubscribe link", "error", 400, false);
  const { data, error } = await getAdmin().from("client_portals")
    .update({ client_emails_enabled: false }).eq("token", token).select("id").maybeSingle();
  if (error) {
    console.error("[unsubscribe] portal client opt-out failed:", error.message);
    return page(FAILED, "error", 500, false);
  }
  if (!data) return page("Invalid or expired unsubscribe link", "error", 404, false);
  return page("You won't get any more emails about this client portal. The portal link still works.", "success", 200, false);
}

export async function GET(req: NextRequest) {
  const portal = req.nextUrl.searchParams.get("portal");
  if (portal !== null) return unsubscribePortalClient(portal);

  const token = req.nextUrl.searchParams.get("token");
  const type = req.nextUrl.searchParams.get("type") ?? "all";

  if (!token || !(UNSUBSCRIBE_TYPES as readonly string[]).includes(type)) {
    return page("Invalid unsubscribe link", "error", 400);
  }

  const db = getAdmin();
  const { data: prefs } = await db.from("notification_preferences")
    .select("id")
    .eq("unsubscribe_token", token)
    .maybeSingle();

  if (!prefs) {
    return page("Invalid or expired unsubscribe link", "error", 404);
  }

  const update: Record<string, boolean> = {};
  if (type === "all") {
    update.email_enabled = false;
  } else {
    update[type] = false;
  }

  const { error } = await db.from("notification_preferences").update(update).eq("id", prefs.id);
  if (error) {
    console.error("[unsubscribe] failed:", error.message);
    return page(FAILED, "error", 500);
  }

  const msg = type === "all"
    ? "You have been unsubscribed from all SignToShip email notifications."
    : `You have been unsubscribed from "${type.replace(/_/g, " ")}" notifications.`;

  return page(msg, "success", 200);
}

function html(message: string, type: "success" | "error", settingsLink: boolean): string {
  const color = type === "success" ? "#10b981" : "#ef4444";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Unsubscribe</title></head>
<body style="margin:0;padding:60px 20px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;text-align:center">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;padding:40px 32px">
<div style="font-size:40px;margin-bottom:16px">${type === "success" ? "✅" : "⚠️"}</div>
<h1 style="font-size:20px;font-weight:800;color:#0f172a;margin:0 0 12px">${type === "success" ? "Unsubscribed" : "Error"}</h1>
<p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 24px">${message}</p>
${settingsLink ? `<p style="color:#94a3b8;font-size:12px">You can re-enable notifications in your <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://www.signtoship.com"}/settings?tab=notifications" style="color:#0ea5e9">SignToShip settings</a>.</p>` : ""}
</div></body></html>`;
}
