/**
 * Clean-up for the free proposal preview. The model is asked to use the figures in the visitor's
 * brief, but it sometimes still writes bracket placeholders such as "[fee]" or "[timeline]". Visitors
 * read those as unfinished work, so any placeholder that slips through is turned into plain wording.
 */

const MONEY = /^(fee|fees|price|prices|pricing|budget|cost|costs|rate|amount|total|quote)$/i;
const TIME = /^(timeline|time ?frame|deadline|date|dates|duration|delivery date|delivery time|schedule)$/i;
const WHO = /^(client|client name|company|company name|name|business|business name|your name|your company)$/i;

/** Replaces one placeholder's inner text with natural wording. */
function plainWording(inner: string): string {
  const key = inner.trim().replace(/[_-]+/g, " ");
  if (MONEY.test(key)) return "the agreed amount";
  if (TIME.test(key)) return "the agreed timeline";
  if (WHO.test(key)) return "your team";
  // Unknown placeholder: keep the words, drop the brackets, so nothing looks like a blank to fill in.
  return key.toLowerCase();
}

/** Short bracketed tokens only (up to 3 words), so real bracketed text is left alone. */
const PLACEHOLDER = /\[\s*([A-Za-z][A-Za-z _-]{0,30}?)\s*\]/g;

/** Same, but also captures a "the " just before it, so "within the [timeline]" does not become "the the". */
const PLACEHOLDER_WITH_ARTICLE = /(\bthe\s+)?\[\s*([A-Za-z][A-Za-z _-]{0,30}?)\s*\]/gi;

export function removePlaceholders(text: string): string {
  return text.replace(PLACEHOLDER_WITH_ARTICLE, (match, article: string | undefined, inner: string) => {
    if (inner.trim().split(/\s+/).length > 3) return match;
    const words = plainWording(inner);
    // plainWording may start with "the ": keep only one article.
    if (article && words.startsWith("the ")) return article[0] === "T" ? `The ${words.slice(4)}` : words;
    return `${article ?? ""}${words}`;
  });
}

/** True if the text still contains a bracket placeholder (used by tests and logging). */
export function hasPlaceholder(text: string): boolean {
  return new RegExp(PLACEHOLDER.source).test(text);
}
