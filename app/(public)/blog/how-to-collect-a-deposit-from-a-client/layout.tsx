import type { Metadata } from "next";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/blog/how-to-collect-a-deposit-from-a-client");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
