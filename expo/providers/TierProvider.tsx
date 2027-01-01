import createContextHook from "@nkzw/create-context-hook";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import {
  ANDROID_PACKAGE,
  PLAY_PRODUCT_ID,
  pickUnlimitedPackage,
  storeSubFrom,
  type StoreSub,
  fetchCurrentOffering,
  fetchCustomerInfo,
  hasUnlimitedEntitlement,
  identifyRevenueCatUser,
  onCustomerInfoUpdate,
  purchasePackage as rcPurchasePackage,
  restorePurchases as rcRestorePurchases,
} from "@/lib/revenuecat";
import { doc, onSnapshot, runTransaction } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Two-tier subscription model:
 *   - "free"      : everyone starts here
 *   - "unlimited" : single paid tier ($19.99/mo) that unlocks all premium gates
 *
 * The tier state is now sourced primarily from RevenueCat's "unlimited"
 * entitlement (see lib/revenuecat.ts). AsyncStorage is still used as a
 * write-through cache so the UI doesn't flash to "free" while RevenueCat
 * boots. `purchaseUnlimited()` opens the store sheet through RevenueCat and
 * flips `tier` on success.
 */
export type Tier = "free" | "unlimited";

export const UNLIMITED_PRICE = "$19.99 / mo";
export const UNLIMITED_PRICE_LABEL = "$19.99/mo";

export const FREE_LIMITS = {
  likes: 10,
  dislikes: 10,
  swipes: 25,
  rewinds: 10,
  messages: 5,
  boostMin: 60,
  boostsPerMonth: 1,
};

export const UNLIMITED_LIMITS = {
  boostMin: 60,
  boostsPerMonth: 2,
};

const KEY = "hmongdate.tier.v1";
const USAGE_KEY = "hmongdate.usage.v2";

type Usage = {
  date: string;
  likes: number;
  dislikes: number;
  swipes: number;
  rewinds: number;
  messages: number;
  boostUsedAt?: number;
  boostActiveUntil?: number;
  /** Timestamps (ms) of each boost START in the trailing 30 days. */
  boostHistory?: number[];
  seenIds: string[];
};

function today(): string {
  // Reset at midnight Central Time (America/Chicago).
  // Note: this handles both CST and CDT automatically via Intl.
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  // Returns e.g. "06/28/2026" — fine as a stable cache key
  return fmt.format(new Date());
}

const DISLIKE_START = 0;

function emptyUsage(): Usage {
  return { date: today(), likes: 0, dislikes: 0, swipes: 0, rewinds: 0, messages: 0, boostHistory: [], seenIds: [] };
}

// Migrate any legacy stored tier value ("plus"/"gold") to "unlimited".
function normalizeTier(raw: string | null): Tier {
  if (!raw) return "free";
  if (raw === "free") return "free";
  // anything else (plus / gold / unlimited) → unlimited
  return "unlimited";
}

export const [TierProvider, useTier] = createContextHook(() => {
  const [tier, setTier] = useState<Tier>("free");
  // Real store subscription status from RevenueCat (null until loaded)
  const [sub, setSub] = useState<StoreSub | null>(null);
  const [storePrice, setStorePrice] = useState<string | null>(null);
  const [usage, setUsage] = useState<Usage>(emptyUsage());
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [showLimitModal, setShowLimitModal] = useState<boolean>(false);
  const [show75Modal, setShow75Modal] = useState<boolean>(false);
  // Per-account storage so plan status and daily counts never carry over between accounts on one phone
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const sfx = uid ? `:${uid}` : ":signed-out";

  useEffect(() => {
    let cancelled = false;
    setHydrated(false);
    setTier("free"); setSub(null); setStorePrice(null); setUsage(emptyUsage());
    (async () => {
      try {
        const [t, u] = await Promise.all([
          AsyncStorage.getItem(KEY + sfx),
          AsyncStorage.getItem(USAGE_KEY + sfx),
        ]);
        if (cancelled) return;
        const normalized = normalizeTier(t);
        setTier(normalized);
        if (t && t !== normalized) {
          try { await AsyncStorage.setItem(KEY + sfx, normalized); } catch (_e) {}
        }
        if (u && u !== "null") {
          try { const parsed = JSON.parse(u) as Usage; setUsage(parsed?.date === today() ? { ...emptyUsage(), ...parsed } : {
            ...emptyUsage(), boostHistory: parsed?.boostHistory ?? [], boostActiveUntil: parsed?.boostActiveUntil,
          }); } catch (_e) { setUsage(emptyUsage()); }
        }
      } catch (e) { console.log("tier hydrate", e); }
      finally { if (!cancelled) setHydrated(true); }
    })();
    return () => { cancelled = true; };
  }, [sfx]);

  const persistUsage = useCallback(async (u: Usage) => {
    try { await AsyncStorage.setItem(USAGE_KEY + sfx, JSON.stringify(u)); } catch (e) { console.log("usage persist", e); }
  }, [sfx]);

  const setTierAndPersist = useCallback(async (t: Tier) => {
    setTier(t);
    try { await AsyncStorage.setItem(KEY + sfx, t); } catch (e) { console.log("tier save", e); }
  }, [sfx]);

  // ---- RevenueCat sync ----
  // Once the AsyncStorage cache has hydrated, ask RevenueCat for the source of
  // truth. If the "unlimited" entitlement is active there, we're paid — no
  // matter what the cache said. Also subscribes to live updates so a renewal
  // or store-side cancellation flips the tier in-app.
  useEffect(() => {
    if (!hydrated) return;
    let disposed = false;
    (async () => {
      if (!uid) return;
      // Make sure RevenueCat is on this account before reading its entitlement
      await identifyRevenueCatUser(uid);
      const info = await fetchCustomerInfo();
      if (disposed) return;
      if (info) apply(info);
      const offering = await fetchCurrentOffering();
      const pkg = offering ? pickUnlimitedPackage(offering) : null;
      if (!disposed) setStorePrice(pkg?.product.priceString ?? null);
    })();
    function apply(info: Parameters<typeof hasUnlimitedEntitlement>[0]) {
      if (disposed || !uid || !info) return;
      const entitled = hasUnlimitedEntitlement(info);
      setTier(entitled ? "unlimited" : "free");
      setSub(storeSubFrom(info));
      AsyncStorage.setItem(KEY + sfx, entitled ? "unlimited" : "free").catch(() => {});
    }
    const unsub = onCustomerInfoUpdate(apply);
    // Coming back from Google Play (e.g. after cancelling) → re-check the real status
    const appSub = AppState.addEventListener("change", (st) => { if (st === "active") fetchCustomerInfo().then(apply); });
    return () => {
      disposed = true;
      unsub();
      appSub.remove();
    };
  }, [hydrated, uid, sfx]);

  const purchaseUnlimited = useCallback(async (): Promise<{ ok: boolean; error?: string; cancelled?: boolean }> => {
    // 1. Grab the current offering from RevenueCat
    const offering = await fetchCurrentOffering();
    if (!offering) {
      return { ok: false, error: "Store is unavailable right now. Please try again later." };
    }

    // Compare checkout against the last price displayed to this member.
    const pkg = pickUnlimitedPackage(offering);
    if (!pkg) {
      setStorePrice(null);
      return { ok: false, error: "The monthly plan is currently unavailable. Please try again later." };
    }

    if (pkg.product.priceString !== storePrice) {
      setStorePrice(pkg.product.priceString);
      return { ok: false, error: "Review the updated monthly price, then tap Go Unlimited to confirm.", cancelled: true };
    }
    // 3. Open the native purchase sheet
    const res = await rcPurchasePackage(pkg);
    if (res.cancelled) return { ok: false, cancelled: true };
    if (!res.ok) return { ok: false, error: res.error ?? "Purchase failed." };
    if (!res.entitled) {
      return { ok: false, error: "Purchase completed but entitlement not yet active. Try Restore Purchases in a moment." };
    }

    // 4. Success — flip tier and load the real renewal status
    await setTierAndPersist("unlimited");
    const info = await fetchCustomerInfo();
    if (info) setSub(storeSubFrom(info));
    return { ok: true };
  }, [setTierAndPersist, storePrice]);

  // Cancelling happens in Google Play; the status above refreshes when the member comes back
  const manageSubscription = useCallback(async (): Promise<boolean> => {
    const fallback = Platform.OS === "ios"
      ? "itms-apps://apps.apple.com/account/subscriptions"
      : `https://play.google.com/store/account/subscriptions?sku=${PLAY_PRODUCT_ID}&package=${ANDROID_PACKAGE}`;
    const url = sub?.managementURL ?? (Platform.OS === "web" ? null : fallback);
    if (Platform.OS === "web") { if (!url) return false; window.open(url, "_blank"); return true; }
    try { await Linking.openURL(url ?? fallback); return true; } catch (_e) { return false; }
  }, [sub?.managementURL]);

  const restorePurchases = useCallback(async (): Promise<{ ok: boolean; entitled: boolean; error?: string }> => {
    const res = await rcRestorePurchases();
    if (!res.ok) return { ok: false, entitled: false, error: res.error };
    if (res.entitled) await setTierAndPersist("unlimited");
    const info = await fetchCustomerInfo();
    if (info) setSub(storeSubFrom(info));
    return { ok: true, entitled: res.entitled };
  }, [setTierAndPersist]);

  // Complimentary Unlimited (e.g. Google Play reviewer) — set only by an admin, rules block self-grant
  const [complimentary, setComplimentary] = useState<boolean>(false);
  // Free Unlimited week earned by inviting 3 friends (granted by the server)
  const [referralUntil, setReferralUntil] = useState<number>(0);
  const [, setTick] = useState<number>(0);
  useEffect(() => {
    if (!user?.uid) { setComplimentary(false); setReferralUntil(0); return; }
    return onSnapshot(doc(db, "users", user.uid), (s) => {
      setComplimentary(s.data()?.complimentaryUnlimited === true);
      const until = s.data()?.referralUnlimitedUntil;
      setReferralUntil(typeof until?.toMillis === "function" ? until.toMillis() : 0);
    }, () => {});
  }, [user?.uid]);
  useEffect(() => {
    const left = referralUntil - Date.now();
    if (left <= 0 || left > 2_000_000_000) return;
    const t = setTimeout(() => setTick((n) => n + 1), left + 1000);
    return () => clearTimeout(t);
  }, [referralUntil]);

  const isPaid = tier === "unlimited" || complimentary || referralUntil > Date.now();
  // Paying through the store (vs. a free gift); only these members can cancel/manage
  const hasStoreSub = tier === "unlimited";
  // Set only when RevenueCat reports auto-renew is off
  const subEndsAt = hasStoreSub && sub?.active && !sub.willRenew ? sub.expiresAt : null;
  const freeUntil = !hasStoreSub && !complimentary && referralUntil > Date.now() ? referralUntil : null;
  // Where the member manages billing: the store they actually bought from
  const store = sub?.store ?? (Platform.OS === "web" ? null : Platform.OS === "ios" ? "APP_STORE" : "PLAY_STORE");
  const storeName = store === "PLAY_STORE" ? "Google Play" : store === "APP_STORE" ? "the App Store" : "your billing page";
  const priceLabel = storePrice ? `${storePrice} / mo` : Platform.OS === "web" ? UNLIMITED_PRICE : "Check monthly price";

  const checkAndPrompt = useCallback((next: Usage) => {
    if (isPaid) return;
    const overLikes = next.likes >= FREE_LIMITS.likes;
    const overSwipes = next.swipes >= FREE_LIMITS.swipes;
    const overRewinds = next.rewinds >= FREE_LIMITS.rewinds;
    const overMsgs = next.messages >= FREE_LIMITS.messages;
    if (overLikes || overSwipes || overRewinds || overMsgs) {
      setShowLimitModal(true);
      return;
    }
    const pct =
      next.likes / FREE_LIMITS.likes * 100 >= 75 ||
      next.swipes / FREE_LIMITS.swipes * 100 >= 75 ||
      next.rewinds / FREE_LIMITS.rewinds * 100 >= 75 ||
      next.messages / FREE_LIMITS.messages * 100 >= 75;
    if (pct) setShow75Modal(true);
  }, [isPaid]);

  const consumeLike = useCallback((_profileId?: string): boolean => {
    if (!isPaid && usage.likes >= FREE_LIMITS.likes) {
      setShowLimitModal(true);
      return false;
    }
    const next: Usage = { ...usage, likes: usage.likes + 1 };
    setUsage(next);
    persistUsage(next);
    checkAndPrompt(next);
    return true;
  }, [isPaid, usage, persistUsage, checkAndPrompt]);

  const consumeSwipe = useCallback((profileId?: string): boolean => {
    if (!isPaid && usage.swipes >= FREE_LIMITS.swipes) {
      setShowLimitModal(true);
      return false;
    }
    const seen = profileId ? Array.from(new Set([...usage.seenIds, profileId])).slice(-500) : usage.seenIds;
    const next: Usage = { ...usage, swipes: usage.swipes + 1, seenIds: seen };
    setUsage(next);
    persistUsage(next);
    checkAndPrompt(next);
    return true;
  }, [isPaid, usage, persistUsage, checkAndPrompt]);

  const markSeen = useCallback((profileId: string) => {
    if (!profileId) return;
    const seen = Array.from(new Set([...usage.seenIds, profileId])).slice(-500);
    const next: Usage = { ...usage, seenIds: seen };
    setUsage(next);
    persistUsage(next);
  }, [usage, persistUsage]);

  const consumeDislike = useCallback((): boolean => {
    const next: Usage = { ...usage, dislikes: usage.dislikes + 1 };
    setUsage(next);
    persistUsage(next);
    return true;
  }, [usage, persistUsage]);

  /** `silent` skips the Discover limit pop-ups (caller shows its own message). */
  const consumeRewind = useCallback((silent?: boolean): boolean => {
    if (!isPaid && usage.rewinds >= FREE_LIMITS.rewinds) {
      if (!silent) setShowLimitModal(true);
      return false;
    }
    const next: Usage = { ...usage, rewinds: usage.rewinds + 1 };
    setUsage(next);
    persistUsage(next);
    if (!silent) checkAndPrompt(next);
    return true;
  }, [isPaid, usage, persistUsage, checkAndPrompt]);

  const consumeMessage = useCallback((): boolean => {
    if (!isPaid && usage.messages >= FREE_LIMITS.messages) {
      setShowLimitModal(true);
      return false;
    }
    const next: Usage = { ...usage, messages: usage.messages + 1 };
    setUsage(next);
    persistUsage(next);
    checkAndPrompt(next);
    return true;
  }, [isPaid, usage, persistUsage, checkAndPrompt]);

  // Daily limits reset independently of the rolling, account-wide boost allowance.
  useEffect(() => {
    if (!hydrated || !uid) return;
    const refresh = () => {
      setUsage(old => old.date === today() ? old : { ...emptyUsage(), boostHistory: old.boostHistory, boostActiveUntil: old.boostActiveUntil });
      setTick(n => n + 1);
    };
    const timer = setInterval(refresh, 60000);
    const sub = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [hydrated, uid]);

  const [boost, setBoost] = useState<{ owner: string; history: number[]; until: number } | null>(null);
  useEffect(() => {
    setBoost(null);
    if (!uid || !hydrated) return;
    return onSnapshot(doc(db, "users", uid, "private", "boosts"), snap => {
      if (snap.exists()) setBoost({owner: uid, history: snap.get("history") ?? [], until: snap.get("until") ?? 0});
    }, err => console.log("[boost] sync", err));
  }, [uid, hydrated]);

  const synced = boost?.owner === uid ? boost : null;
  const boostHistory = synced?.history ?? usage.boostHistory ?? [];
  const boostActiveUntil = synced?.until ?? usage.boostActiveUntil ?? 0;
  const changeBoost = useCallback(async (start: boolean) => {
    if (!uid || !hydrated) throw new Error("Account not ready");
    const ref = doc(db, "users", uid, "private", "boosts");
    const profile = doc(db, "users", uid);
    return runTransaction(db, async tx => {
      const snap = await tx.get(ref);
      const now = Date.now();
      const history: number[] = snap.exists() ? snap.get("history") ?? [] : usage.boostHistory ?? [];
      const recent = history.filter(ts => now - ts < 30 * 86400000);
      const limits = isPaid ? UNLIMITED_LIMITS : FREE_LIMITS;
      if (start) {
        if ((snap.get("until") ?? usage.boostActiveUntil ?? 0) > now || recent.length >= limits.boostsPerMonth) return false;
        recent.push(now);
      }
      const until = start ? now + limits.boostMin * 60000 : 0;
      tx.set(ref, {history: recent, until});
      tx.update(profile, {boostedUntil: until});
      return true;
    });
  }, [uid, hydrated, usage.boostHistory, usage.boostActiveUntil, isPaid]);
  const startBoost = useCallback(() => changeBoost(true), [changeBoost]);
  const stopBoost = useCallback(() => changeBoost(false), [changeBoost]);

  // Turn the boost off automatically the moment it expires
  const [, setBoostTick] = useState<number>(0);
  useEffect(() => {
    const left = boostActiveUntil - Date.now();
    if (left <= 0) return;
    const t = setTimeout(() => setBoostTick((n) => n + 1), left + 500);
    return () => clearTimeout(t);
  }, [boostActiveUntil]);

  const boostActive = boostActiveUntil > Date.now();
  const boostsLeft = Math.max(0, (isPaid ? UNLIMITED_LIMITS.boostsPerMonth : FREE_LIMITS.boostsPerMonth) - boostHistory.filter((ts) => Date.now() - ts < 30 * 24 * 60 * 60 * 1000).length);

  const remaining = {
    likes: isPaid ? Infinity : Math.max(0, FREE_LIMITS.likes - usage.likes),
    dislikes: isPaid ? Infinity : Math.max(0, FREE_LIMITS.dislikes - usage.dislikes),
    swipes: isPaid ? Infinity : Math.max(0, FREE_LIMITS.swipes - usage.swipes),
    rewinds: isPaid ? Infinity : Math.max(0, FREE_LIMITS.rewinds - usage.rewinds),
    messages: isPaid ? Infinity : Math.max(0, FREE_LIMITS.messages - usage.messages),
  };

  return {
    tier,
    isPaid,
    boostsLeft,
    subEndsAt,
    hasStoreSub,
    freeUntil,
    priceLabel,
    priceReady: !!storePrice,
    manageSubscription,
    storeName,
    purchaseUnlimited,
    restorePurchases,
    usage: { ...usage, boostHistory, boostActiveUntil },
    remaining,
    consumeLike,
    consumeDislike,
    consumeSwipe,
    markSeen,
    consumeRewind,
    consumeMessage,
    startBoost,
    stopBoost,
    boostActive,
    showLimitModal,
    setShowLimitModal,
    show75Modal,
    setShow75Modal,
    hydrated,
  };
});
