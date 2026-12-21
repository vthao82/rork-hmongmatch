import type { Profile } from "@/mocks/profiles";
import type { OnboardingData } from "@/providers/OnboardingProvider";
import { fitsSeeking } from "@/lib/discoverProfiles";

export type ExploreFilters = {
  ageMin: number;
  ageMax: number;
  seeking: string[];
  country: string | null;
  states: string[];
  includeMyState: boolean;
  goals: string[];
  // Unlimited only
  clans: string[];
  religions: string[];
  educations: string[];
  dialects: string[];
};

const n = (v?: string | null) => (v ?? "").trim().toLowerCase();

/** Saved filters, or defaults from my enrollment answers. */
export function filtersFor(me: OnboardingData): ExploreFilters {
  const f = me.exploreFilters;
  return {
    ageMin: f?.ageMin ?? me.ageMin ?? 18,
    ageMax: f?.ageMax ?? me.ageMax ?? 45,
    seeking: me.seeking ?? [],
    country: f?.country ?? null,
    states: f?.states ?? [],
    includeMyState: f?.includeMyState ?? true,
    goals: f?.goals ?? (me.lookingFor ? [me.lookingFor] : []),
    clans: f?.clans ?? [],
    religions: f?.religions ?? [],
    educations: f?.educations ?? [],
    dialects: f?.dialects ?? [],
  };
}

export function passesExploreFilters(p: Profile, f: ExploreFilters, me: OnboardingData, paid: boolean): boolean {
  if (p.age && (p.age < f.ageMin || p.age > f.ageMax)) return false;
  if (!fitsSeeking(f.seeking, p.genders)) return false;
  if (f.country && n(p.hometownCountry) !== n(f.country)) return false;
  if (f.states.length && !f.states.some((s) => n(s) === n(p.hometownState))) return false;
  if (!f.states.length && !f.includeMyState && me.hometownState && n(p.hometownState) === n(me.hometownState)) return false;
  if (f.goals.length && !f.goals.includes(p.lookingFor)) return false;
  if (!paid) return true;
  if (f.clans.length && !f.clans.some((c) => n(c) === n(p.clan))) return false;
  if (f.religions.length && !f.religions.includes(p.religion ?? "")) return false;
  if (f.educations.length && !f.educations.includes(p.education ?? "")) return false;
  if (f.dialects.length && !f.dialects.includes(p.dialect ?? "")) return false;
  return true;
}

/** How many filters differ from "show everyone" (for the badge). */
export function activeFilterCount(f: ExploreFilters, paid: boolean): number {
  const age = f.ageMin !== 18 || f.ageMax !== 99;
  const gender = f.seeking.length > 0 && !f.seeking.includes("everyone");
  const base = [age, gender, f.country, f.states.length, !f.includeMyState, f.goals.length].filter(Boolean).length;
  const extra = paid ? [f.clans, f.religions, f.educations, f.dialects].filter((x) => x.length).length : 0;
  return base + extra;
}
