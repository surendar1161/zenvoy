"use client";

/**
 * Welcome product tour: a looping screen recording plus three steps, shown once after
 * sign-up or on a new account's first dashboard visit (rules in lib/product-tour.ts).
 * `?tour=1` on any dashboard page opens it again, for a replay or a manual check.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "antd";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { SIGNUP_FLAG_PARAM } from "@/lib/signup-conversion";
import {
  TOUR_CTA_HREF,
  TOUR_MEDIA,
  TOUR_PENDING_EVENT,
  TOUR_PENDING_KEY,
  TOUR_SEEN_FIELD,
  TOUR_STEPS,
  shouldShowTour,
} from "@/lib/product-tour";

const REPLAY_PARAM = "tour";

/** localStorage prefix for a per-account marker set on close, so this device skips the tour
 * even if the cached session's user_metadata has not caught up with the account yet. */
const SEEN_LOCAL_PREFIX = "dealpilot_tour_seen:";

function readLocalSeen(userId: string | undefined): boolean {
  if (!userId) return false;
  try {
    return window.localStorage.getItem(SEEN_LOCAL_PREFIX + userId) === "1";
  } catch {
    return false;
  }
}

function writeLocalSeen(userId: string | null) {
  if (!userId) return;
  try {
    window.localStorage.setItem(SEEN_LOCAL_PREFIX + userId, "1");
  } catch {
    // ignore
  }
}

function readPendingMarker(): boolean {
  try {
    return window.sessionStorage.getItem(TOUR_PENDING_KEY) === "1";
  } catch {
    return false;
  }
}

function clearPendingMarker() {
  try {
    window.sessionStorage.removeItem(TOUR_PENDING_KEY);
  } catch {
    // ignore
  }
}

export default function WelcomeTour() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const shownRef = useRef(false);
  const userIdRef = useRef<string | null>(null);

  const evaluate = useCallback(async () => {
    if (shownRef.current) return;
    const url = new URL(window.location.href);
    const replay = url.searchParams.get(REPLAY_PARAM) === "1";
    const hasSignupFlag = url.searchParams.has(SIGNUP_FLAG_PARAM);
    const hasPendingMarker = readPendingMarker();

    // getSession reads the locally stored session (no network call), which is enough for a
    // UI decision and keeps this cheap on every dashboard load.
    let seenAt: unknown = null;
    let accountCreatedAt: unknown = null;
    try {
      const { data } = await createClient().auth.getSession();
      const user = data.session?.user;
      if (!user && !replay) return;
      userIdRef.current = user?.id ?? null;
      if (!replay && readLocalSeen(user?.id)) {
        clearPendingMarker();
        return;
      }
      seenAt = user?.user_metadata?.[TOUR_SEEN_FIELD];
      accountCreatedAt = user?.created_at;
    } catch {
      // Unknown account state: only a sign-up signal is enough to show it
    }
    if (!replay && !shouldShowTour({ hasSignupFlag, hasPendingMarker, seenAt, accountCreatedAt })) {
      clearPendingMarker();
      return;
    }
    if (shownRef.current) return;
    shownRef.current = true;
    clearPendingMarker();
    setOpen(true);
    trackEvent("tour_shown", { replay });
  }, []);

  useEffect(() => {
    evaluate();
    const onPending = () => { evaluate(); };
    window.addEventListener(TOUR_PENDING_EVENT, onPending);
    return () => window.removeEventListener(TOUR_PENDING_EVENT, onPending);
  }, [evaluate]);

  const close = useCallback((viaCta: boolean) => {
    setOpen(false);
    trackEvent(viaCta ? "tour_cta_click" : "tour_dismissed");

    const url = new URL(window.location.href);
    if (url.searchParams.has(REPLAY_PARAM)) {
      url.searchParams.delete(REPLAY_PARAM);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
    // Remember on this device and on the account, so it never shows again anywhere
    writeLocalSeen(userIdRef.current);
    createClient().auth.updateUser({ data: { [TOUR_SEEN_FIELD]: new Date().toISOString() } }).catch(() => {});

    if (viaCta) router.push(TOUR_CTA_HREF);
  }, [router]);

  return (
    <Modal
      open={open}
      onCancel={() => close(false)}
      footer={null}
      width={880}
      centered
      destroyOnHidden
      title={null}
      styles={{ body: { padding: 0 } }}
    >
      <div className="grid gap-0 overflow-hidden rounded-xl md:grid-cols-[1.45fr_1fr]">
        <div className="flex items-center bg-[#0B1220] p-3">
          <video
            className="w-full rounded-lg shadow-lg"
            autoPlay
            muted
            loop
            playsInline
            poster={TOUR_MEDIA.poster}
            aria-label="Product tour: write a proposal with AI, send a link, and the client signs"
          >
            <source src={TOUR_MEDIA.webm} type="video/webm" />
            <source src={TOUR_MEDIA.mp4} type="video/mp4" />
            {/* Very old browsers: fall back to the GIF */}
            <img src={TOUR_MEDIA.gif} alt="Product tour of DealPilot" className="w-full rounded-lg" />
          </video>
        </div>
        <div className="flex flex-col p-6">
          <div className="text-[12px] font-bold uppercase tracking-wide text-brand-600">Welcome to DealPilot</div>
          <h2 className="mt-1 font-display text-[22px] font-extrabold leading-tight text-ink">
            From job post to signed deal in three steps
          </h2>
          <ol className="mt-5 space-y-4">
            {TOUR_STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[13px] font-bold text-brand-700">
                  {i + 1}
                </span>
                <div>
                  <div className="text-[14px] font-bold text-ink">{step.title}</div>
                  <div className="text-[13px] leading-snug text-ink-500">{step.body}</div>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-auto flex items-center gap-3 pt-6">
            <button
              type="button"
              onClick={() => close(true)}
              className="dp-btn-primary h-10 flex-1 rounded-xl px-4 text-[14px] font-bold text-white"
            >
              Generate your first proposal
            </button>
            <button
              type="button"
              onClick={() => close(false)}
              className="h-10 rounded-xl px-3 text-[13px] font-semibold text-ink-500 hover:text-ink"
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
