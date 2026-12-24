"use client";

/**
 * Thin, dismissible offer bar above the home page nav. Dismissal is remembered in localStorage.
 * Copy only states what every plan gets: the Free plan limits come from lib/plans.ts.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRightOutlined, CloseOutlined } from "@ant-design/icons";
import { getPlan } from "@/lib/plans";

const KEY = "sts_announce_dismissed_v1";

export default function AnnouncementBar() {
  const [show, setShow] = useState(false); // hidden until storage is read, so it never flashes

  useEffect(() => {
    try { setShow(localStorage.getItem(KEY) !== "1"); } catch { setShow(true); }
  }, []);

  if (!show) return null;
  const free = getPlan("free").limits;

  return (
    <div className="mx-auto mb-2 flex max-w-6xl items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2 text-[12.5px] text-white shadow-soft sm:text-[13px]">
      <span className="hidden shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold sm:inline">Free plan</span>
      <span className="min-w-0 text-center">
        Paste a job post, get a finished proposal. {free.proposals} proposals and {free.contracts} contracts a month free, no card needed.
      </span>
      <Link href="/sign-up" className="hidden shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1 font-semibold text-brand-700 hover:bg-white/90 sm:inline-flex">
        Start free <ArrowRightOutlined className="text-[10px]" />
      </Link>
      <button
        type="button"
        aria-label="Dismiss announcement"
        onClick={() => { try { localStorage.setItem(KEY, "1"); } catch { /* storage blocked */ } setShow(false); }}
        className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/15 hover:text-white"
      >
        <CloseOutlined className="text-[10px]" />
      </button>
    </div>
  );
}
