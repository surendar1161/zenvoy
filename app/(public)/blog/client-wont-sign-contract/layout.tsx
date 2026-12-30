import type { Metadata } from "next";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/blog/client-wont-sign-contract");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
