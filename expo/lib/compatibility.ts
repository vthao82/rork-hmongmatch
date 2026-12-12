import type { Profile } from "@/mocks/profiles";
import type { OnboardingData } from "@/providers/OnboardingProvider";

const n = (v?: string | null) => (v ?? "").trim().toLowerCase();
const DAY = 86_400_000;
const MAX_SCORE = 21;

const GOALS: Record<string, string> = {
  long: "a long-term partner",
  "long-open": "long-term, open to short",
  "short-open": "short-term, open to long",
  short: "short-term fun",
  friends: "new friends",
  unsure: "still figuring it out",
};

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Picks rotate every 2 days. */
export function pickPeriod(now = Date.now()): number {
  return Math.floor(now / (2 * DAY));
}

export type Compat = { score: number; percent: number; reasons: string[] };

/** Score how well someone fits me, with the human-readable reasons (most important first). */
export function compatibility(me: OnboardingData, p: Profile, now = Date.now()): Compat {
  const reasons: string[] = [];
  let score = 0;
  if (n(me.hometownState) && n(p.hometownState) === n(me.hometownState)) {
    score += 3;
    if (n(me.hometownCity) && n(p.hometownCity) === n(me.hometownCity)) { score += 2; reasons.push(`Both in ${p.hometownCity}`); }
    else reasons.push(`Both in ${p.hometownState}`);
  }
  if (me.lookingFor && p.lookingFor === me.lookingFor) {
    score += 3;
    reasons.push(`Both looking for ${GOALS[me.lookingFor] ?? "the same thing"}`);
  }
  const shared = (p.interests ?? []).filter((i) => (me.interests ?? []).includes(i));
  if (shared.length) {
    score += Math.min(shared.length, 5);
    const shown = shared.slice(0, 3).join(", ");
    reasons.push(`You both like ${shown}${shared.length > 3 ? ` +${shared.length - 3} more` : ""}`);
  }
  if (me.dialect && me.dialect !== "other" && p.languages?.[0] === me.dialect) { score += 2; reasons.push(`Both speak ${me.dialect === "green" ? "Green" : "White"} Hmong`); }
  if (p.verified) score += 1;
  if ((p.prompts?.length ?? 0) > 0) score += 1;
  // Favor people who are actually around
  const idle = p.lastActiveAt ? now - p.lastActiveAt : Infinity;
  if (idle < DAY) score += 4;
  else if (idle < 3 * DAY) score += 3;
  else if (idle < 7 * DAY) score += 2;
  else if (idle > 30 * DAY) score -= 2;
  const percent = Math.max(40, Math.min(99, Math.round(40 + (59 * Math.max(score, 0)) / MAX_SCORE)));
  return { score, percent, reasons };
}

/** Best fit for this 2-day period, skipping recent picks; stable tie-break per period. */
export function bestPick(
  me: OnboardingData,
  candidates: Profile[],
  period: number,
  avoid: Set<string>
): { profile: Profile; compat: Compat } | null {
  const pool = candidates.filter((p) => !avoid.has(p.id));
  const list = pool.length ? pool : candidates;
  let best: { profile: Profile; compat: Compat; tie: number } | null = null;
  for (const p of list) {
    const compat = compatibility(me, p);
    const tie = hash(`${period}:${p.id}`);
    if (!best || compat.score > best.compat.score || (compat.score === best.compat.score && tie > best.tie)) best = { profile: p, compat, tie };
  }
  return best ? { profile: best.profile, compat: best.compat } : null;
}
