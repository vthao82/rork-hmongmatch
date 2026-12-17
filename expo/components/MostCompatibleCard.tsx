import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Sparkles } from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection, onSnapshot } from "firebase/firestore";
import Colors from "@/constants/colors";
import { useAllProfiles, passesPrefs, useSeePrefs, useMyMatches } from "@/lib/discoverProfiles";
import { useOnboarding } from "@/providers/OnboardingProvider";
import { useBlocks } from "@/providers/BlockProvider";
import { bestPick, compatibility, pickPeriod } from "@/lib/compatibility";
import { db } from "@/lib/firebase";
import { useUid } from "@/lib/useUid";

type Saved = { period: number; pickId: string | null; recent: string[] };
const KEY = "mostCompatible";

/** Everyone I've already liked or passed on, live. */
function useSwipedIds(uid?: string): Set<string> | null {
  const [ids, setIds] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(collection(db, "users", uid, "swipes"), (snap) => setIds(new Set(snap.docs.map((d) => d.id))), () => setIds(new Set()));
  }, [uid]);
  return ids;
}

/** The most compatible person for me, rotating every 2 days. */
export default function MostCompatibleCard() {
  const router = useRouter();
  const { byId } = useAllProfiles();
  const { data } = useOnboarding();
  const { hidden } = useBlocks();
  const { matches } = useMyMatches();
  const myUid = useUid();
  const prefs = useSeePrefs();
  const swiped = useSwipedIds(myUid);
  const [saved, setSaved] = useState<Saved | null>(null);
  const period = pickPeriod();

  useEffect(() => {
    if (!myUid) return;
    AsyncStorage.getItem(`${KEY}:${myUid}`)
      .then((raw) => setSaved(raw ? JSON.parse(raw) : { period: 0, pickId: null, recent: [] }))
      .catch(() => setSaved({ period: 0, pickId: null, recent: [] }));
  }, [myUid]);

  const eligible = useMemo(() => {
    if (!swiped) return null;
    const matched = new Set(matches.map((m) => m.otherId));
    return Object.values(byId).filter(
      (p) => p.id !== myUid && !p.id.startsWith("seed-") && p.photos.length > 0 && !hidden.has(p.id) && !swiped.has(p.id) && !matched.has(p.id) && passesPrefs(p, prefs)
    );
  }, [byId, hidden, myUid, prefs, swiped, matches]);

  const pick = useMemo(() => {
    if (!eligible || !saved) return null;
    const kept = saved.period === period ? eligible.find((p) => p.id === saved.pickId) : undefined;
    if (kept) return { profile: kept, compat: compatibility(data, kept) };
    return bestPick(data, eligible, period, new Set(saved.recent));
  }, [eligible, saved, period, data]);

  useEffect(() => {
    if (!pick || !saved || !myUid) return;
    if (saved.period === period && saved.pickId === pick.profile.id) return;
    const next: Saved = { period, pickId: pick.profile.id, recent: [pick.profile.id, ...saved.recent.filter((x) => x !== pick.profile.id)].slice(0, 6) };
    setSaved(next);
    AsyncStorage.setItem(`${KEY}:${myUid}`, JSON.stringify(next)).catch(() => {});
  }, [pick, saved, period, myUid]);

  if (!pick) return null;
  const p = pick.profile;
  const reasons = pick.compat.reasons;
  return (
    <TouchableOpacity style={s.card} activeOpacity={0.9} onPress={() => router.push(`/user/${p.id}`)} testID="most-compatible-card">
      <Image source={{ uri: p.photos[0] }} style={s.photo} contentFit="cover" contentPosition="top" />
      <View style={s.body}>
        <View style={s.tagRow}>
          <Sparkles size={14} color={Colors.gold} />
          <Text style={s.tag}>Most Compatible</Text>
          <View style={s.pct} testID="most-compatible-percent"><Text style={s.pctText}>{pick.compat.percent}% match</Text></View>
        </View>
        <Text style={s.name} numberOfLines={1} testID="most-compatible-name">{p.name}{p.age ? `, ${p.age}` : ""}</Text>
        {reasons.length ? (
          reasons.slice(0, 3).map((r) => <Text key={r} style={s.reason} numberOfLines={1}>• {r}</Text>)
        ) : (
          <Text style={s.reason}>Picked for you</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: "row", gap: 14, padding: 12, borderRadius: 20, backgroundColor: "rgba(15,6,31,0.55)", borderWidth: 1, borderColor: "rgba(212,168,67,0.5)", marginTop: 16 },
  photo: { width: 84, height: 112, borderRadius: 14 },
  body: { flex: 1, justifyContent: "center" },
  tagRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  tag: { color: Colors.gold, fontSize: 12, fontWeight: "800" as const, letterSpacing: 0.5, textTransform: "uppercase" as const },
  pct: { backgroundColor: "rgba(212,168,67,0.18)", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  pctText: { color: Colors.gold, fontSize: 11, fontWeight: "800" as const },
  name: { color: "#FFF", fontSize: 20, fontWeight: "800" as const, marginTop: 6, marginBottom: 2 },
  reason: { color: "rgba(255,255,255,0.78)", fontSize: 13, marginTop: 2 },
});
