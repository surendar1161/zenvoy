import type { Metadata } from "next";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/blog/best-e-signature-tools-for-freelancers");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
