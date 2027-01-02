import type { Metadata } from "next";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/blog/qwilr-vs-signtoship-consultants");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
