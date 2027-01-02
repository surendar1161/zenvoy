import { createHash } from "node:crypto";
import { HANDOFF_SCRIPT } from "@/lib/extension-handoff";

/**
 * Landing page for the Chrome extension. A route handler, not a page, on purpose: it must not
 * inherit the root layout, which loads Google and Vercel tags. See lib/extension-handoff.ts.
 */
const SCRIPT_HASH = createHash("sha256").update(HANDOFF_SCRIPT).digest("base64");

const HTML = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Opening SignToShip</title></head>
<body><p>Opening your proposal…</p><noscript><p>Turn on JavaScript, or <a href="/generate">start a proposal</a> and paste your brief.</p></noscript>
<script>${HANDOFF_SCRIPT}</script></body>
</html>`;

export function GET() {
  return new Response(HTML, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'none'; script-src 'sha256-${SCRIPT_HASH}'; base-uri 'none'; frame-ancestors 'none'`,
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "no-store",
    },
  });
}
