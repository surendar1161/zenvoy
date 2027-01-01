import type { Metadata } from "next";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/blog/better-proposals-vs-signtoship-web-agencies");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
