/**
 * POST /api/lead-magnet: stores a lead-magnet email and hands back the pack.
 *
 * Uses a plain insert: lead_captures lets anyone INSERT but has no UPDATE
 * policy, so an upsert (ON CONFLICT DO UPDATE) is refused by row-level security
 * and every sign-up used to fail. An email that is already on the list
 * (unique violation 23505) counts as success, so a repeat visitor still gets
 * the pack (shown on the page) but is not emailed again.
 * Returns { success, packUrl, emailed }.
 */
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendLeadMagnetEmail } from "@/lib/email";
import { PACK_PATH } from "@/lib/proposal-pack";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://www.signtoship.com";

export async function POST(req: NextRequest) {
  try {
    const { email, name, source = "lead_magnet", magnet = "proposal_templates" } = await req.json().catch(() => ({}));

    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ error: "Valid email required" }, { status: 400 });
    }
    const cleanEmail = email.toLowerCase().trim();
    const cleanName = typeof name === "string" && name.trim() ? name.trim().slice(0, 120) : null;

    const supabase = await createClient();
    const { error } = await supabase.from("lead_captures").insert({
      email: cleanEmail,
      name: cleanName,
      source: String(source).slice(0, 60),
      magnet: String(magnet).slice(0, 60),
      ip_address: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || null,
      user_agent: req.headers.get("user-agent") || null,
    });

    if (error && error.code !== "23505") {
      console.error("[lead-magnet]", error.code, error.message);
      return NextResponse.json({ error: "Failed to save" }, { status: 500 });
    }

    // Email only on the first sign-up for an address, so the form cannot be used
    // to send the same person mail again and again.
    const emailed = error ? false : await sendLeadMagnetEmail(cleanEmail, cleanName, `${APP_URL}${PACK_PATH}`);
    return NextResponse.json({ success: true, packUrl: PACK_PATH, emailed });
  } catch (err: any) {
    console.error("[lead-magnet]", err?.message);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
