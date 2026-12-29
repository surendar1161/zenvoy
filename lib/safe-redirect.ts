/**
 * Returns a path on this site that is safe to redirect to after sign-in.
 * Full URLs, "//host", "/\host" and "@host" could send the user to another site, so they
 * fall back to the dashboard.
 */
export function safeRedirectPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || /[\\\u0000-\u001f]/.test(next)) return fallback;
  const base = "http://local.invalid";
  try {
    const url = new URL(next, base);
    // Rebuilt from the parsed URL; "/.//host" would normalise to "//host", so check again.
    const path = `${url.pathname}${url.search}${url.hash}`;
    return url.origin === base && !path.startsWith("//") ? path : fallback;
  } catch {
    return fallback;
  }
}
