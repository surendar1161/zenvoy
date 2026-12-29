import { BLOG_POSTS, type BlogPost } from "@/lib/blog";
import { BLOG_FEED_PATH } from "@/lib/seo";

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const rssDate = (dateIso: string) => new Date(`${dateIso}T00:00:00Z`).toUTCString();

/** RSS 2.0 feed of the blog, newest post first. */
export function buildBlogFeed(appUrl: string, posts: BlogPost[] = BLOG_POSTS): string {
  const sorted = [...posts].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  const items = sorted.map((post) => {
    const url = `${appUrl}/blog/${post.slug}`;
    return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(post.excerpt)}</description>
      <category>${escapeXml(post.tag)}</category>
      <pubDate>${rssDate(post.dateIso)}</pubDate>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>SignToShip Blog</title>
    <link>${appUrl}/blog</link>
    <atom:link href="${appUrl}${BLOG_FEED_PATH}" rel="self" type="application/rss+xml" />
    <description>Guides on proposals, pricing, contracts and running client work.</description>
    <language>en</language>
${sorted.length ? `    <lastBuildDate>${rssDate(sorted[0].dateIso)}</lastBuildDate>\n` : ""}${items.join("\n")}
  </channel>
</rss>
`;
}
