"use client";

/**
 * Loads and saves the signed-in user's skills profile. The profile is private to
 * its owner (RLS), and the database enforces the size limits too; the checks here
 * only give friendly messages.
 */
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isPlatformId, normalizeSkills, type PlatformId, type SkillProfileInput } from "@/lib/job-fit";

export interface SkillProfile extends SkillProfileInput {
  headline: string;
  preferred_platforms: PlatformId[];
}

export const EMPTY_PROFILE: SkillProfile = {
  headline: "", skills: [], services: [], rate_min: null, rate_max: null, currency: "USD",
  min_budget: null, preferred_platforms: [], avoid_keywords: [],
};

export type SaveResult = { ok: true } | { ok: false; error: string };

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function useSkillProfile() {
  const [profile, setProfile] = useState<SkillProfile>(EMPTY_PROFILE);
  const [exists, setExists] = useState(false);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const { data } = await supabase.from("skill_profiles").select("*").eq("user_id", user.id).maybeSingle();
    if (data) {
      setProfile({
        headline: data.headline ?? "",
        skills: normalizeSkills(data.skills),
        services: normalizeSkills(data.services, 20),
        rate_min: toNumber(data.rate_min),
        rate_max: toNumber(data.rate_max),
        currency: (data.currency ?? "USD").toUpperCase(),
        min_budget: toNumber(data.min_budget),
        preferred_platforms: (Array.isArray(data.preferred_platforms) ? data.preferred_platforms : []).filter(isPlatformId),
        avoid_keywords: normalizeSkills(data.avoid_keywords, 30),
      });
      setExists(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  async function save(input: SkillProfile): Promise<SaveResult> {
    const clean: SkillProfile = {
      headline: input.headline.trim().slice(0, 160),
      skills: normalizeSkills(input.skills),
      services: normalizeSkills(input.services, 20),
      rate_min: toNumber(input.rate_min),
      rate_max: toNumber(input.rate_max),
      currency: (input.currency || "USD").trim().toUpperCase().slice(0, 3),
      min_budget: toNumber(input.min_budget),
      preferred_platforms: input.preferred_platforms.filter(isPlatformId),
      avoid_keywords: normalizeSkills(input.avoid_keywords, 30),
    };
    if (clean.skills.length === 0 && clean.services.length === 0) {
      return { ok: false, error: "Add at least one skill or service." };
    }
    if (clean.currency.length !== 3) return { ok: false, error: "Use a 3-letter currency code, for example USD." };
    if (clean.rate_min != null && clean.rate_max != null && clean.rate_min > clean.rate_max) {
      return { ok: false, error: "Your minimum rate cannot be higher than your maximum rate." };
    }

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "You are not signed in." };

    const { error } = await supabase.from("skill_profiles").upsert({ ...clean, user_id: user.id }, { onConflict: "user_id" });
    if (error) return { ok: false, error: error.message };
    setProfile(clean);
    setExists(true);
    return { ok: true };
  }

  return { profile, exists, loading, save, reload };
}
