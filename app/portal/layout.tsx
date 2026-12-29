import { PRIVATE_LINK_METADATA } from "@/lib/seo";

/** Private client portal links: anyone with the link can open one, but search engines must not list it. */
export const metadata = PRIVATE_LINK_METADATA;

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
