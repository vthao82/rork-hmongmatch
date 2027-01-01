import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  limit, documentId, startAfter, orderBy, type QueryDocumentSnapshot,
  getDocs,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
  type DocumentData,
} from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import type { Profile } from "@/mocks/profiles";
import { useBlocks } from "@/providers/BlockProvider";
import { useOnboarding } from "@/providers/OnboardingProvider";
import { tsToMillis, isActiveNow, activeLabel } from "@/lib/presence";
import { useUid } from "@/lib/useUid";
import { useIsAdmin } from "@/lib/events";

const QUEUE_LIMIT = 100;

function calcAge(birthday: string | null | undefined): number {
  if (!birthday) return 0;
  // Accept MM/DD/YYYY or ISO
  const d = new Date(birthday);
  if (Number.isNaN(d.getTime())) {
    // Try MM/DD/YYYY
    const parts = birthday.split("/");
    if (parts.length === 3) {
      const m = Number(parts[0]) - 1;
      const day = Number(parts[1]);
      const y = Number(parts[2]);
      const d2 = new Date(y, m, day);
      if (!Number.isNaN(d2.getTime())) return ageFromDate(d2);
    }
    return 0;
  }
  return ageFromDate(d);
}

function ageFromDate(d: Date): number {
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

function locationLabel(row: DocumentData): string {
  const city = row.hometownCity as string | null | undefined;
  const state = row.hometownState as string | null | undefined;
  const country = row.hometownCountry as string | null | undefined;
  return [city, state, country].filter(Boolean).join(", ") || "Nearby";
}

function rowToProfile(id: string, row: DocumentData): Profile {
  const lastActiveAt = tsToMillis(row.lastActiveAt);
  const showActiveStatus = row.showActiveStatus !== false;
  return {
    id,
    name: (row.name as string) ?? "Anonymous",
    age: calcAge(row.birthday as string),
    clan: (row.clan as string) ?? "—",
    location: locationLabel(row),
    distance: "Nearby",
    bio: (row.bio as string) ?? "",
    photos: Array.isArray(row.photos) ? (row.photos as string[]).filter((u) => /^https?:\/\//i.test(u)) : [],
    interests: Array.isArray(row.interests) ? (row.interests as string[]) : [],
    languages: row.dialect === "other" ? (row.dialectOther ? [row.dialectOther as string] : []) : row.dialect ? [row.dialect as string] : [],
    lookingFor: (row.lookingFor as string) ?? "",
    isOnline: isActiveNow(lastActiveAt, showActiveStatus),
    lastActive: activeLabel(lastActiveAt, showActiveStatus),
    lastActiveAt,
    showActiveStatus,
    createdAtMs: tsToMillis(row.createdAt),
    verified: !!row.photoVerified,
    hometownCity: (row.hometownCity as string) ?? null,
    hometownState: (row.hometownState as string) ?? null,
    hometownCountry: (row.hometownCountry as string) ?? null,
    genders: Array.isArray(row.genders) ? (row.genders as string[]) : [],
    seeking: Array.isArray(row.seeking) ? (row.seeking as string[]) : [],
    categories: Array.isArray(row.categories) ? (row.categories as string[]) : [],
    dialect: (row.dialect as string) ?? null,
    education: (row.education as string) ?? null,
    work: (row.work as string) ?? null,
    religion: (row.religion as string) ?? null,
    boostedUntil: typeof row.boostedUntil === "number" ? row.boostedUntil : null,
    prompts: Array.isArray(row.prompts) ? (row.prompts as { q: string; a: string }[]) : row.prompt?.q && row.prompt?.a ? [row.prompt] : [],
  };
}

export type SeePrefs = { myClan?: string | null; hideSameClan?: boolean; verifiedOnly?: boolean; seeking?: string[]; ageMin?: number; ageMax?: number };

/** My "who I see" settings from Settings, applied live everywhere. */
export function useSeePrefs(): SeePrefs {
  const { data } = useOnboarding();
  return useMemo(
    () => ({ myClan: data.clan, hideSameClan: data.hideSameClan, verifiedOnly: data.verifiedOnly, seeking: data.seeking, ageMin: data.ageMin, ageMax: data.ageMax }),
    [data.clan, data.hideSameClan, data.verifiedOnly, data.seeking, data.ageMin, data.ageMax]
  );
}

/** Member's own "who I see" settings: interested in, age range, verified-only and hide-my-clan. */
export function passesPrefs(p: Profile, prefs: SeePrefs): boolean {
  if (prefs.seeking && !fitsSeeking(prefs.seeking, p.genders)) return false;
  if (p.age && prefs.ageMin && p.age < prefs.ageMin) return false;
  if (p.age && prefs.ageMax && p.age > prefs.ageMax) return false;
  if (prefs.verifiedOnly && !p.verified) return false;
  if (prefs.hideSameClan && prefs.myClan && norm(p.clan) === norm(prefs.myClan)) return false;
  return true;
}

const SEEK_TO_GENDER: Record<string, string> = { men: "man", women: "woman", beyond: "beyond" };

/** True if someone with `theirGenders` fits the viewer's `mySeeking` choice. Empty/"everyone" = show all. */
export function fitsSeeking(mySeeking: string[] | undefined, theirGenders: string[] | undefined): boolean {
  const list = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).map((x) => String(x).toLowerCase());
  const seek = list(mySeeking);
  if (seek.length === 0 || seek.includes("everyone")) return true;
  const genders = list(theirGenders);
  return seek.some((s) => genders.includes(SEEK_TO_GENDER[s] ?? s));
}

function norm(v: string | null | undefined): string {
  return (v ?? "").trim().toLowerCase();
}

/**
 * Sort by location proximity (state/city match against the current user).
 * 1) Same city + same state → highest priority
 * 2) Same state → next
 * 3) Everyone else → last (stable within group)
 */
function sortByLocation(list: Profile[], myCity: string | null, myState: string | null): Profile[] {
  const me = { city: norm(myCity), state: norm(myState) };
  if (!me.city && !me.state) return list;
  const score = (p: Profile): number => {
    const pc = norm(p.hometownCity ?? null);
    const ps = norm(p.hometownState ?? null);
    if (me.city && me.state && pc === me.city && ps === me.state) return 3;
    if (me.state && ps === me.state) return 2;
    return 1;
  };
  return [...list].sort((a, b) => score(b) - score(a));
}

/**
 * Hook: fetches discoverable profiles for the current user from Firestore.
 * Excludes self and anyone the current user has already swiped on.
 */
export function useDiscoverProfiles() {
  const { hidden } = useBlocks();
  const authUid = useUid();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const request = useRef(0);
  const page = useRef<{ cursor: QueryDocumentSnapshot; seen: Set<string>; city: string | null; state: string | null } | null>(null);
  const [more, setMore] = useState(false);
  const load = useCallback(async (append = false) => {
    const previous = append ? page.current : null;
    const token = ++request.current;
    setLoading(true);
    setError(null);
    try {
      if (!authUid) return;
      const [usersSnap, swipes, mine] = await Promise.all([
        getDocs(query(collection(db, "users"), orderBy(documentId()),
          ...(previous ? [startAfter(previous.cursor)] : []), limit(QUEUE_LIMIT))),
        previous ? null : getDocs(collection(db, "users", authUid, "swipes")),
        previous ? null : getDoc(doc(db, "users", authUid)),
      ]);
      if (token !== request.current) return;
      const seen = previous?.seen ?? new Set(swipes?.docs.map(d => d.id));
      seen.add(authUid);
      const city = previous?.city ?? mine?.data()?.hometownCity ?? null;
      const state = previous?.state ?? mine?.data()?.hometownState ?? null;
      const cursor = usersSnap.docs[usersSnap.size - 1];
      page.current = cursor ? { cursor, seen, city, state } : null;
      setMore(usersSnap.size === QUEUE_LIMIT);
      const list: Profile[] = [];
      usersSnap.forEach((d) => {
        if (seen.has(d.id)) return;
        // Hide dev-only seed profiles from real users (their uids start with
        // "seed-"). Firebase Auth uids never start with "seed-", so real users
        // are unaffected. Delete these docs from Firestore before launch if
        // you want a fully clean database — see docs/DELETE_SEEDS.md.
        if (d.id.startsWith("seed-")) return;
        const row = d.data();
        // Require at least one photo so swipe cards look right
        const hasPhotos = Array.isArray(row.photos) && row.photos.some((u: unknown) => typeof u === "string" && /^https?:\/\//i.test(u));
        if (!hasPhotos || row.blockedByAdmin === true || row.isAdmin === true || row.hiddenFromMembers === true) return;
        list.push(rowToProfile(d.id, row));
      });

      setProfiles(old => sortByLocation(previous ? [...old, ...list] : list, city, state));
    } catch (e: any) {
      if (token !== request.current) return;
      console.log("[discover] load error", e);
      setError(e?.message ?? "Failed to load profiles");
      setMore(false);
    } finally {
      if (token === request.current) setLoading(false);
    }
  }, [authUid]);

  useEffect(() => {
    page.current = null;
    setProfiles([]);
    setMore(false);
    if (authUid) void load();
    return () => { request.current++; };
  }, [load, authUid]);

  const prefs = useSeePrefs();
  const visible = useMemo(() => {
    const now = Date.now();
    const list = profiles.filter((p) => !hidden.has(p.id) && passesPrefs(p, prefs));
    // Boosted profiles go to the front while their boost is active
    const boosted = list.filter((p) => (p.boostedUntil ?? 0) > now);
    return boosted.length ? [...boosted, ...list.filter((p) => !((p.boostedUntil ?? 0) > now))] : list;
  }, [profiles, hidden, prefs]);
  const loadMore = useCallback(() => { if (more && !loading && page.current) void load(true); }, [more, loading, load]);
  return { profiles: visible, loading, error, more, loadMore, reload: () => load() };
}

/** Resolve known members in batches. Only directory views need the full collection. */
export function useAllProfiles(ids?: string[]) {
  const key = ids ? JSON.stringify([...new Set(ids.filter(id => id && !id.includes("/")))].sort()) : null;
  const generation = useRef(0);
  const { hidden } = useBlocks();
  const authUid = useUid();
  const iAmAdmin = useIsAdmin();
  const [rows, setRows] = useState<{ p: Profile; staff: boolean }[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const load = useCallback(async () => {
    const token = ++generation.current;
    setLoading(true);
    try {
      const wanted: string[] | null = key ? JSON.parse(key) : null;
      const docs: QueryDocumentSnapshot[] = [];
      if (wanted) {
        for (let i = 0; i < wanted.length; i += 30) {
          const result = await getDocs(query(collection(db, "users"), where(documentId(), "in", wanted.slice(i, i + 30))));
          if (generation.current !== token) return;
          docs.push(...result.docs);
        }
      } else {
        docs.push(...(await getDocs(collection(db, "users"))).docs);
      }
      if (generation.current !== token) return;
      setRows(docs.map((d) => ({ p: rowToProfile(d.id, d.data()), staff: d.data().isAdmin === true || d.data().hiddenFromMembers === true })));
    } catch (e) {
      if (token !== generation.current) return;
      console.log("[useAllProfiles] error", e);
      setRows([]);
    } finally {
      if (generation.current === token) setLoading(false);
    }
  }, [authUid, key]);

  useEffect(() => {
    setRows([]);
    if (authUid) void load();
    return () => { generation.current++; };
  }, [load, authUid]);

  // Admin and review accounts are staff-only: hidden from members everywhere (admins see all)
  const byId = useMemo(() => {
    const map: Record<string, Profile> = {};
    rows.forEach(({ p, staff }) => { if (!staff || p.id === authUid || iAmAdmin) map[p.id] = p; });
    return map;
  }, [rows, authUid, iAmAdmin]);

  // Blocked people (either direction) disappear from every lookup in the app
  const visible = useMemo(() => {
    if (hidden.size === 0) return byId;
    const out: Record<string, Profile> = {};
    Object.entries(byId).forEach(([k, v]) => { if (!hidden.has(k)) out[k] = v; });
    return out;
  }, [byId, hidden]);
  return { byId: visible, loading, reload: load };
}

/**
 * Hook: subscribe to matches involving the current user.
 * Each match doc lives at /matches/{sortedUid1_sortedUid2} with userIds: string[].
 */
export type MatchInfo = { matchId: string; otherId: string; createdAt: number | null; celebratedBy: string[]; unmatchedBy: string[]; deleted: boolean };

/** Staff (admin + review) account ids, fetched once per session; members never see or count them. */
let staffCache: Promise<Set<string>> | null = null;
function loadStaffIds(): Promise<Set<string>> {
  if (!staffCache) {
    staffCache = Promise.all([
      getDocs(query(collection(db, "users"), where("isAdmin", "==", true))),
      getDocs(query(collection(db, "users"), where("hiddenFromMembers", "==", true))),
    ])
      .then(([a, b]) => new Set([...a.docs, ...b.docs].map((d) => d.id)))
      .catch(() => { staffCache = null; return new Set<string>(); });
  }
  return staffCache;
}

export function useStaffIds(): Set<string> | null {
  const uid = useUid();
  const [ids, setIds] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (!uid) return;
    let on = true;
    loadStaffIds().then((s) => { if (on) setIds(s); });
    return () => { on = false; };
  }, [uid]);
  return ids;
}

export function useMyMatches() {
  const { hidden } = useBlocks();
  const [all, setAll] = useState<MatchInfo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const uid = useUid();
  const iAmAdmin = useIsAdmin();
  const staff = useStaffIds();

  useEffect(() => {
    if (!uid) {
      setAll([]);
      setLoading(false);
      return;
    }
    const q = query(collection(db, "matches"), where("userIds", "array-contains", uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: MatchInfo[] = [];
        snap.forEach((d) => {
          const r = d.data();
          const otherId = (r.userIds as string[]).find((x) => x !== uid);
          if (otherId) {
            list.push({
              matchId: d.id,
              otherId,
              createdAt: tsToMillis(r.createdAt),
              celebratedBy: Array.isArray(r.celebratedBy) ? (r.celebratedBy as string[]) : [],
              unmatchedBy: Array.isArray(r.unmatchedBy) ? (r.unmatchedBy as string[]) : [],
              deleted: Array.isArray(r.deletedUsers) && (r.deletedUsers as string[]).includes(otherId),
            });
          }
        });
        setAll(list);
        setLoading(false);
      },
      (e) => {
        console.log("[useMyMatches] error", e);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [uid]);

  // Staff chats (admin / review accounts) stay hidden from members, so they never show as unread (held back until the staff list loads)
  const isStaff = useCallback((id: string) => !iAmAdmin && (staff === null || staff.has(id)), [iAmAdmin, staff]);
  const matches = useMemo(() => all.filter((m) => !hidden.has(m.otherId) && m.unmatchedBy.length === 0 && !isStaff(m.otherId)), [all, hidden, isStaff]);
  // People I unmatched (Settings → Unmatched people lets me undo)
  const unmatchedByMe = useMemo(() => all.filter((m) => !!uid && m.unmatchedBy.includes(uid) && !hidden.has(m.otherId) && !isStaff(m.otherId)), [all, hidden, uid, isStaff]);
  const matchIds = useMemo(() => matches.map((m) => m.otherId), [matches]);
  // Members who deleted their account: their chats stay, shown as "Deleted member"
  const deletedIds = useMemo(() => new Set(matches.filter((m) => m.deleted).map((m) => m.otherId)), [matches]);
  return { matchIds, matches, unmatchedByMe, deletedIds, loading };
}

/** Hook: live list of user ids who liked the current user and haven't been swiped on yet. */
export function useLikedMe() {
  const [likerIds, setLikerIds] = useState<string[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [mySwiped, setMySwiped] = useState<Set<string>>(new Set());
  const uid = useUid();

  useEffect(() => {
    if (!uid) return;
    const unsubLikes = onSnapshot(
      collection(db, "users", uid, "likesReceived"),
      (snap) => {
        setLikerIds(snap.docs.map((d) => d.id));
        const c: Record<string, string> = {};
        snap.docs.forEach((d) => { const v = d.data().comment; if (typeof v === "string" && v.trim()) c[d.id] = v; });
        setComments(c);
      },
      (e) => console.log("[useLikedMe] error", e)
    );
    const unsubMine = onSnapshot(
      collection(db, "users", uid, "swipes"),
      (snap) => setMySwiped(new Set(snap.docs.map((d) => d.id))),
      (e) => console.log("[useLikedMe] my swipes error", e)
    );
    return () => {
      unsubLikes();
      unsubMine();
    };
  }, [uid]);

  return { likerIds: likerIds.filter((id) => !mySwiped.has(id)), comments };
}

/**
 * Record a swipe and (if mutual) create a match.
 * Returns { isMatch: true } when the other user already liked you.
 */
export async function recordSwipe(
  targetUserId: string,
  liked: boolean,
  comment?: string
): Promise<{ ok: boolean; isMatch?: boolean; matchId?: string; error?: string }> {
  const me = auth.currentUser;
  if (!me) return { ok: false, error: "Not signed in" };
  if (!targetUserId) return { ok: false, error: "Missing target" };

  try {
    // Save my swipe at users/{me}/swipes/{target}
    const mySwipeRef = doc(db, "users", me.uid, "swipes", targetUserId);
    await setDoc(mySwipeRef, {
      liked,
      likerId: me.uid,
      targetId: targetUserId,
      createdAt: serverTimestamp(),
    });

    // Mirror likes into the target's inbox so their "Likes You" list is live
    const inboxRef = doc(db, "users", targetUserId, "likesReceived", me.uid);
    const note = comment?.trim().slice(0, 300);
    if (liked) await setDoc(inboxRef, { likerId: me.uid, createdAt: serverTimestamp(), ...(note ? { comment: note } : {}) });
    else await deleteDoc(inboxRef).catch(() => {});

    if (!liked) return { ok: true, isMatch: false };

    // If liked, check if the target user has already liked me back
    const theirSwipeRef = doc(db, "users", targetUserId, "swipes", me.uid);
    const theirSnap = await getDoc(theirSwipeRef);
    if (theirSnap.exists() && theirSnap.data()?.liked === true) {
      // It's a match — create a deterministic matchId so we don't double-create
      const ids = [me.uid, targetUserId].sort();
      const matchId = `${ids[0]}_${ids[1]}`;
      const matchRef = doc(db, "matches", matchId);
      const existing = await getDoc(matchRef);
      const ex = existing.exists() ? existing.data() : null;
      const unmatchedBy: string[] = Array.isArray(ex?.unmatchedBy) ? ex!.unmatchedBy : [];
      if (!ex || !ex.createdAt) {
        await setDoc(matchRef, { userIds: ids, createdAt: serverTimestamp(), unmatchedBy: [], celebratedBy: [] }, { merge: true });
        return { ok: true, isMatch: true, matchId };
      }
      // Liking again only undoes MY unmatch; if they unmatched me it stays hidden
      if (unmatchedBy.includes(me.uid)) await updateDoc(matchRef, { unmatchedBy: arrayRemove(me.uid) });
      const stillUnmatched = unmatchedBy.some((u) => u !== me.uid);
      return { ok: true, isMatch: !stillUnmatched, matchId };
    }

    return { ok: true, isMatch: false };
  } catch (e: any) {
    console.log("[discover] recordSwipe error", e);
    return { ok: false, error: e?.message ?? "Swipe failed" };
  }
}

/** Unmatch: hides the chat for both people (messages are kept and return if they match again). */
export async function unmatchUser(otherUid: string): Promise<boolean> {
  const me = auth.currentUser;
  if (!me || !otherUid) return false;
  try {
    const ids = [me.uid, otherUid].sort();
    await updateDoc(doc(db, "matches", ids.join("_")), { unmatchedBy: arrayUnion(me.uid) });
    return true;
  } catch (e) {
    console.log("[unmatch] error", e);
    return false;
  }
}

/** Undo my unmatch — the chat returns unless the other person also unmatched. */
export async function rematchUser(otherUid: string): Promise<boolean> {
  const me = auth.currentUser;
  if (!me || !otherUid) return false;
  try {
    await updateDoc(doc(db, "matches", [me.uid, otherUid].sort().join("_")), { unmatchedBy: arrayRemove(me.uid) });
    return true;
  } catch (e) {
    console.log("[rematch] error", e);
    return false;
  }
}

/**
 * Delete a previously recorded swipe (used by Rewind on the paid tier).
 * This lets the disliked/liked user appear in Discover again later.
 * Best-effort; failures are logged and ignored.
 */
export async function deleteSwipe(targetUserId: string): Promise<void> {
  const me = auth.currentUser;
  if (!me || !targetUserId) return;
  try {
    await deleteDoc(doc(db, "users", me.uid, "swipes", targetUserId));
    await deleteDoc(doc(db, "users", targetUserId, "likesReceived", me.uid)).catch(() => {});
  } catch (e) {
    console.log("[discover] deleteSwipe error", e);
  }
}
