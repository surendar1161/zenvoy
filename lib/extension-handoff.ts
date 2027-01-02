import { parseExtData, type GeneratePrefill } from "@/lib/generate-prefill";

/**
 * Carries a brief from the SignToShip Chrome extension to the proposal form.
 *
 * The extension opens /from-extension#<base64url JSON>. The part after "#" is never sent to the
 * server, and that page loads no analytics or ad tags, so the client's text stays out of logs,
 * Google and Vercel Analytics. The page moves the text into sessionStorage (this tab only) and
 * goes on to /generate. Do not put the text in a query string instead: every normal page reports
 * its address to the ad and analytics tags.
 */
export const EXTENSION_BRIEF_KEY = "signtoship_extension_brief";
export const EXTENSION_BRIEF_TTL_MS = 60 * 60 * 1000;
export const MAX_EXTENSION_DATA = 20_000;

type Store = Pick<Storage, "getItem" | "removeItem">;

function tabStore(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Returns the waiting brief and removes it, so it fills the form once. Null if absent, old or malformed. */
export function takeExtensionBrief(
  projectTypes: readonly string[],
  store: Store | null = tabStore(),
  now: number = Date.now(),
): GeneratePrefill | null {
  try {
    const raw = store?.getItem(EXTENSION_BRIEF_KEY);
    if (!raw) return null;
    store?.removeItem(EXTENSION_BRIEF_KEY);
    const saved = JSON.parse(raw) as { v?: unknown; data?: unknown; savedAt?: unknown };
    if (saved?.v !== 1 || typeof saved.data !== "string" || typeof saved.savedAt !== "number") return null;
    if (now - saved.savedAt > EXTENSION_BRIEF_TTL_MS) return null;
    const prefill = parseExtData(saved.data, projectTypes);
    return Object.keys(prefill).length > 0 ? prefill : null;
  } catch {
    return null;
  }
}

/** Runs on /from-extension: keeps the text for this tab, then replaces the address so it leaves the history entry. */
export const HANDOFF_SCRIPT = `(function(){
  var data = location.hash.slice(1);
  try {
    if (data && data.length <= ${MAX_EXTENSION_DATA}) {
      sessionStorage.setItem("${EXTENSION_BRIEF_KEY}", JSON.stringify({ v: 1, data: data, savedAt: Date.now() }));
    }
  } catch (e) {}
  location.replace("/generate");
})();`;
