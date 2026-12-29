import { readFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { BLOG_POSTS } from "../lib/blog";
import { buildBlogFeed } from "../lib/blog-feed";
import { getSitemapEntries } from "../lib/seo";
import { BlockedUrlError, isPublicAddress, parsePublicUrl, publicOnlyLookup, safeFetch } from "../lib/safe-fetch";
import { GET as robots } from "../app/robots.txt/route";

describe("sitemap dates", () => {
  const entries = getSitemapEntries();
  const dateOf = (path: string) => entries.find((e) => new URL(e.url).pathname === path)?.lastModified;

  it("gives every blog post its own date and the blog index the newest", () => {
    for (const post of BLOG_POSTS) expect(dateOf(`/blog/${post.slug}`)).toBe(post.dateIso);
    expect(dateOf("/blog")).toBe(BLOG_POSTS.map((p) => p.dateIso).sort().at(-1));
  });

  it("matches the date shown on the legal pages", () => {
    for (const page of ["privacy", "terms", "delete-account"]) {
      const shown = readFileSync(`app/(public)/${page}/page.tsx`, "utf8").match(/updated="([^"]+)"/)![1];
      expect(new Date(`${shown} UTC`).toISOString().slice(0, 10)).toBe(dateOf(`/${page}`));
    }
  });

  it("leaves the date out where none is recorded", () => {
    const pricing = entries.find((e) => e.url.endsWith("/pricing"))!;
    expect(pricing).not.toHaveProperty("lastModified");
  });
});

describe("private links", () => {
  it("are noindex, and not blocked in robots.txt, so crawlers can see the tag", async () => {
    const body = await robots().text();
    for (const dir of ["proposal", "contract", "portal", "f"]) {
      const { metadata } = await import(`../app/${dir}/layout.tsx`);
      expect(metadata.robots).toMatchObject({ index: false, follow: false });
      expect(body).not.toContain(`Disallow: /${dir}/`);
    }
  });
});

describe("blog feed", () => {
  it("lists every post, newest first, with special characters escaped", () => {
    const feed = buildBlogFeed("https://x.test");
    expect(feed.match(/<item>/g)).toHaveLength(BLOG_POSTS.length);
    const odd = buildBlogFeed("https://x.test", [
      { ...BLOG_POSTS[0], slug: "old", dateIso: "2026-01-01", title: "A & B <c>" },
      { ...BLOG_POSTS[0], slug: "new", dateIso: "2026-02-01" },
    ]);
    expect(odd).toContain("A &amp; B &lt;c&gt;");
    expect(odd.indexOf("/blog/new")).toBeLessThan(odd.indexOf("/blog/old"));
    expect(odd).toContain("Sun, 01 Feb 2026 00:00:00 GMT");
  });
});

describe("safe website fetch", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "64:ff9b::7f00:1", "2002:7f00:1::", "nonsense"])(
    "treats %s as not public", (ip) => expect(isPublicAddress(ip)).toBe(false));
  it.each(["8.8.8.8", "76.76.21.21", "2606:4700:4700::1111"])("treats %s as public", (ip) => expect(isPublicAddress(ip)).toBe(true));

  it.each(["http://127.0.0.1/", "http://2130706433/", "http://0x7f.1/", "http://[::1]/", "https://example.com:8080/", "ftp://example.com/", "file:///etc/passwd", "https://user:pw@example.com/", "not a url"])(
    "refuses %s", (url) => expect(() => parsePublicUrl(url)).toThrow(BlockedUrlError));
  it("accepts a normal website", () => expect(parsePublicUrl("https://example.com/a?b=1").hostname).toBe("example.com"));

  it("refuses a hostname that resolves to this machine, without connecting to it", async () => {
    let hits = 0;
    const server = http.createServer((_, res) => { hits++; res.end("secret"); });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const port = (server.address() as AddressInfo).port;
    const error = await new Promise<Error>((done) => {
      http.get({ host: "localhost", port, lookup: publicOnlyLookup }, () => done(new Error("connected"))).on("error", done);
    });
    server.close();
    expect(error).toBeInstanceOf(BlockedUrlError);
    expect(hits).toBe(0);
    await expect(safeFetch("http://localhost/")).rejects.toBeInstanceOf(BlockedUrlError);
  });
});
