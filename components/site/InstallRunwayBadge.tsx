"use client";

import { usePathname } from "next/navigation";

/**
 * InstallRunway ownership badge, on the homepage footer only.
 *
 * Kept as the exact HTML they supplied, because a person compares it when reviewing the listing.
 * The image reads "Ownership review · not approved" until then and updates by itself afterwards,
 * so keep the same badge after approval.
 */
export const INSTALLRUNWAY_BADGE_HTML =
  '<a href="https://installrunway.app/ownership-badge/c9c44d278f724f80f81dd7fdae229c30" rel="nofollow"><img src="https://installrunway.app/ownership-badge/c9c44d278f724f80f81dd7fdae229c30.svg" width="226" height="40" alt="InstallRunway launch status" loading="lazy" referrerpolicy="no-referrer"></a>';

export default function InstallRunwayBadge() {
  if (usePathname() !== "/") return null;
  return <div dangerouslySetInnerHTML={{ __html: INSTALLRUNWAY_BADGE_HTML }} />;
}
