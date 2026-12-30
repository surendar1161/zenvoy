import { NextResponse } from "next/server";
import { buildBlogFeed } from "@/lib/blog-feed";

export const dynamic = "force-static";

export function GET() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://dealpilot.co.in";
  return new NextResponse(buildBlogFeed(appUrl), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
