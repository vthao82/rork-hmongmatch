import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { Stack, useRouter } from "expo-router";
import Colors from "@/constants/colors";
import RedBackground from "@/components/RedBackground";
import { useIsAdmin, usePendingEvents } from "@/lib/events";
import { usePendingCards, useApprovedCards } from "@/lib/interestCards";
import { AdminCardRequests, AdminNextUpdate } from "@/components/admin/AdminCards";
import { listUsers, useErrorLogs, type AdminUser } from "@/lib/admin";
import { AdminMembers } from "@/components/admin/AdminMembers";
import { AdminUnlimited, AdminErrors } from "@/components/admin/AdminLists";
import { WEB_READABLE } from "@/lib/webSetup";

type Tab = "overview" | "members" | "requests" | "updates" | "unlimited" | "errors";
const TABS: { id: Tab; label: string }[] = [{ id: "overview", label: "Overview" }, { id: "members", label: "Members" }, { id: "requests", label: "Card requests" }, { id: "updates", label: "Next update" }, { id: "unlimited", label: "Unlimited list" }, { id: "errors", label: "Error log" }];
const DAY = 864e5;

export type MemberFilter = { id: string; label: string; test: (u: AdminUser) => boolean };
const ago = (u: AdminUser, ms: number) => !!u.lastActive && Date.now() - u.lastActive < ms;
const FILTERS: MemberFilter[] = [
  { id: "all", label: "Accounts", test: () => true },
  { id: "finished", label: "Finished profiles", test: (u) => u.onboarded },
  { id: "new", label: "New this week", test: (u) => Date.now() - u.createdAt < 7 * DAY },
  { id: "today", label: "Active today", test: (u) => ago(u, DAY) },
  { id: "week", label: "Active this week", test: (u) => ago(u, 7 * DAY) },
  { id: "unlimited", label: "Unlimited", test: (u) => u.unlimited },
  { id: "blocked", label: "Blocked", test: (u) => u.disabled },
  { id: "inviters", label: "Invited friends", test: (u) => (u.referralCount || 0) > 0 },
];
const UNFINISHED: MemberFilter = { id: "unfinished", label: "Profile not finished", test: (u) => !u.onboarded };

function Stat({ n, label, onPress, id }: { n: number | string; label: string; onPress: () => void; id: string }) {
  return (
    <TouchableOpacity style={s.stat} onPress={onPress} activeOpacity={0.8} testID={`admin-stat-${id}`}>
      <Text style={s.statN}>{n}</Text><Text style={s.statL}>{label} ›</Text>
    </TouchableOpacity>
  );
}

function Overview({ users, pending, errors, onGo, onFilter }: { users: AdminUser[]; pending: number; errors: number; onGo: (t: Tab | "events") => void; onFilter: (f: MemberFilter) => void }) {
  const unfinished = users.filter(UNFINISHED.test).length;
  const tips = [
    pending > 0 ? { t: `${pending} events or card ideas waiting for your review`, go: () => onGo("events"), id: "events" } : null,
    errors > 0 ? { t: `${errors} app errors recorded; check what they mean`, go: () => onGo("errors"), id: "errors" } : null,
    unfinished > 0 ? { t: `${unfinished} sign-up${unfinished === 1 ? "" : "s"} never finished their profile (includes Google test bots)`, go: () => onFilter(UNFINISHED), id: "unfinished" } : null,
  ].filter(Boolean) as { t: string; go: () => void; id: string }[];
  return (
    <View testID="admin-overview">
      <View style={s.stats}>
        {FILTERS.map((f) => (
          <Stat key={f.id} id={f.id} label={f.id === "inviters" ? "Friends invited" : f.label} onPress={() => onFilter(f)}
            n={f.id === "inviters" ? users.reduce((t, u) => t + (u.referralCount || 0), 0) : users.filter(f.test).length} />
        ))}
      </View>
      <Text style={s.h2}>Needs your attention</Text>
      {tips.length === 0 ? <Text style={s.muted}>All caught up.</Text> : tips.map((x) => (
        <TouchableOpacity key={x.id} style={s.tip} onPress={x.go} testID={`admin-tip-${x.id}`}><Text style={s.tipTxt}>{x.t}</Text><Text style={s.tipGo}>Open →</Text></TouchableOpacity>
      ))}
    </View>
  );
}

export default function AdminScreen() {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const [tab, setTab] = useState<Tab>("overview");
  const [filter, setFilter] = useState<MemberFilter | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [err, setErr] = useState<string>("");
  const [partial, setPartial] = useState(false);
  const pendingEvents = usePendingEvents(isAdmin);
  const pendingCards = usePendingCards(isAdmin);
  const approvedCards = useApprovedCards(isAdmin);
  const errors = useErrorLogs();
  const load = useCallback(() => {
    setErr("");
    listUsers().then((r) => { setUsers(r.users); setPartial(!r.full); }).catch((e) => setErr(e?.message ?? "Couldn't load members."));
  }, []);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!isAdmin) return (
    <><Stack.Screen options={{ headerShown: false }} />
      <View style={[s.ct, s.center]}><RedBackground />
        <Text style={s.muted}>Admins only.</Text>
        <TouchableOpacity onPress={() => router.replace("/explore")} style={{ marginTop: 18, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.3)" }} testID="admin-back-home"><Text style={{ color: "#FFF", fontWeight: "700" }}>Back to Hmong Date</Text></TouchableOpacity>
      </View></>
  );
  return (
    <>
      <Stack.Screen options={{ title: "Admin Dashboard", headerStyle: { backgroundColor: "#0a0207" }, headerTintColor: "#FFF" }} />
      <View style={s.ct}>
        <RedBackground />
        <ScrollView contentContainerStyle={[s.scroll, WEB_READABLE, { maxWidth: 900 }]} keyboardShouldPersistTaps="handled" testID="admin-screen">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {TABS.map((x) => (
              <TouchableOpacity key={x.id} style={[s.tab, tab === x.id && s.tabOn]} onPress={() => { setTab(x.id); setFilter(null); }} testID={`admin-tab-${x.id}`}>
                <Text style={[s.tabTxt, tab === x.id && s.tabTxtOn]}>{x.label}{x.id === "errors" && errors.length ? ` (${errors.length})` : x.id === "requests" && pendingCards.length ? ` (${pendingCards.length})` : x.id === "updates" && approvedCards.length ? ` (${approvedCards.length})` : ""}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={{ marginTop: 18 }}>
            {partial && tab !== "errors" ? <Text style={[s.muted, { fontSize: 12, marginBottom: 12 }]} testID="admin-partial-note">Showing members from the database. Last sign-in dates appear once the admin sign-in tool is reachable.</Text> : null}
            {tab === "requests" ? <AdminCardRequests cards={pendingCards} /> : tab === "updates" ? <AdminNextUpdate cards={approvedCards} /> : tab === "errors" ? <AdminErrors /> : tab === "unlimited" ? <AdminUnlimited users={users ?? []} /> : err ? <Text style={s.muted} testID="admin-load-error">{err}</Text> : !users ? <ActivityIndicator color="#FFF" /> : tab === "overview" ? (
              <Overview users={users} pending={pendingEvents.length} errors={errors.length} onGo={(t) => (t === "events" ? router.push("/events") : setTab(t))} onFilter={(f) => { setFilter(f); setTab("members"); }} />
            ) : <AdminMembers users={users} onChanged={load} filter={filter} onClearFilter={() => setFilter(null)} />}
          </View>
        </ScrollView>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  ct: { flex: 1, backgroundColor: Colors.indigo },
  center: { alignItems: "center", justifyContent: "center" },
  scroll: { padding: 18, paddingBottom: 60 },
  tab: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, borderWidth: 1, borderColor: "rgba(255,255,255,0.3)" },
  tabOn: { backgroundColor: Colors.gold, borderColor: Colors.gold },
  tabTxt: { color: "#FFF", fontWeight: "700" as const },
  tabTxtOn: { color: Colors.indigo },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  stat: { flexGrow: 1, minWidth: 140, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  statN: { color: Colors.goldLight, fontSize: 26, fontWeight: "800" as const },
  statL: { color: "rgba(255,255,255,0.75)", fontSize: 12, marginTop: 2 },
  h2: { color: "#FFF", fontSize: 17, fontWeight: "800" as const, marginTop: 24, marginBottom: 8 },
  muted: { color: "rgba(255,255,255,0.7)", fontSize: 14, lineHeight: 21 },
  tip: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "rgba(232,194,122,0.12)", borderRadius: 14, padding: 14, marginTop: 8, borderWidth: 1, borderColor: "rgba(232,194,122,0.4)" },
  tipTxt: { color: "#FFF", flex: 1, fontSize: 14 },
  tipGo: { color: Colors.goldLight, fontWeight: "800" as const },
});
