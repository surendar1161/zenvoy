"use client";

/**
 * Visual project plan shown above the payment schedule: an image drawn by
 * /api/proposal-plan from the proposal's milestones. Wide plans scroll sideways on phones.
 */

import { useEffect, useState } from "react";
import type { Milestone } from "@/lib/types";
import { planAltText, planImageUrl, planInputFromMilestones } from "@/lib/proposal-plan";

interface Props {
  milestones: Milestone[];
  totalBudget: number;
  currency: string;
  title?: string;
  /** Wait this long after the last change before fetching a new image (editor preview). */
  debounceMs?: number;
  /** Heading text; the editor preview uses a shorter one. */
  heading?: string;
}

export function ProposalPlanView({ milestones, totalBudget, currency, title, debounceMs = 0, heading = "Project Plan" }: Props) {
  const input = planInputFromMilestones(milestones, totalBudget, currency, title);
  const liveSrc = planImageUrl(milestones, totalBudget, currency, title);
  const [src, setSrc] = useState(liveSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (liveSrc === src) return;
    const t = setTimeout(() => { setSrc(liveSrc); setFailed(false); }, debounceMs);
    return () => clearTimeout(t);
  }, [liveSrc, src, debounceMs]);

  if (!input.ok || !src) return null;

  return (
    <div className="mb-8">
      <h2 className="text-xl font-bold text-gray-900 mb-2">{heading}</h2>
      <p className="text-sm text-gray-600 mb-4">How the work and payments move from signing to delivery.</p>
      {failed ? (
        <p className="text-xs text-gray-500">The plan diagram could not be drawn. The payment schedule below has the same steps.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={planAltText(input.value)} className="block min-w-[640px] w-full h-auto" onError={() => setFailed(true)} />
        </div>
      )}
    </div>
  );
}
