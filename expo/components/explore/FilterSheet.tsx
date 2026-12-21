import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, Switch, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { X, Crown, SlidersHorizontal } from "lucide-react-native";
import { useOnboarding, type SeekingId } from "@/providers/OnboardingProvider";
import { useTier } from "@/providers/TierProvider";
import { filtersFor, type ExploreFilters } from "@/lib/exploreFilters";
import { CLANS, COUNTRIES, DIALECTS, EDUCATIONS, GOALS, RELIGIONS, SEEKING, US_STATES } from "@/lib/options";
import { Section, Chips, Stepper, Dropdown, LockedRow, GOLD } from "@/components/explore/FilterParts";

const opts = (list: string[]) => list.filter((x) => x !== "Other").map((x) => ({ id: x, label: x }));
const any = (v: string[], all = "Any") => (v.length ? v.join(", ") : all);

export default function FilterSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const ins = useSafeAreaInsets();
  const router = useRouter();
  const { data, update } = useOnboarding();
  const { isPaid } = useTier();
  const [f, setF] = useState<ExploreFilters>(() => filtersFor(data));
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { if (visible) { setF(filtersFor(data)); setOpen(null); } }, [visible]);

  const set = (patch: Partial<ExploreFilters>) => setF((p) => ({ ...p, ...patch }));
  const setSeeking = (v: string[]) => set({ seeking: v.includes("everyone") && !f.seeking.includes("everyone") ? ["everyone"] : v.filter((x) => x !== "everyone") });
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));
  const upgrade = () => { onClose(); router.push("/subscription"); };

  const apply = () => {
    const { seeking, ...rest } = f;
    update({ exploreFilters: rest, seeking: seeking as SeekingId[], ageMin: f.ageMin, ageMax: f.ageMax });
    onClose();
  };
  const reset = () => setF({ ...filtersFor({ ...data, exploreFilters: undefined, ageMin: undefined, ageMax: undefined }), seeking: f.seeking });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={[s.sheet, { paddingBottom: ins.bottom + 12 }]} testID="filter-sheet">
          <View style={s.head}>
            <View style={s.headLeft}><SlidersHorizontal size={18} color={GOLD} /><Text style={s.title}>Filters</Text></View>
            <TouchableOpacity onPress={onClose} hitSlop={10} testID="filter-close"><X size={22} color="rgba(255,255,255,0.8)" /></TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
            <Section title="Age" hint={`${f.ageMin} – ${f.ageMax}${f.ageMax === 99 ? "+" : ""}`} testID="filter-age">
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Stepper label="From" value={f.ageMin} min={18} max={f.ageMax} onChange={(v) => set({ ageMin: v })} testID="filter-age-min" />
                <Stepper label="To" value={f.ageMax} min={f.ageMin} max={99} onChange={(v) => set({ ageMax: v })} testID="filter-age-max" />
              </View>
            </Section>
            <Section title="Interested in" testID="filter-gender">
              <Chips options={SEEKING.map((o) => ({ id: o.id, label: o.title }))} value={f.seeking} onChange={setSeeking} testID="filter-seeking" />
            </Section>
            <Section title="Location" hint={f.country ?? "Anywhere"} testID="filter-location">
              <Dropdown summary={f.country ?? "Any country"} open={open === "country"} onToggle={() => toggle("country")} testID="filter-country">
                <Chips options={opts(COUNTRIES)} value={f.country ? [f.country] : []} single onChange={(v) => set({ country: v[0] ?? null, states: [] })} testID="filter-country-opt" />
              </Dropdown>
              {f.country === "United States" ? (
                <View style={{ marginTop: 12 }}>
                  <Dropdown summary={any(f.states, "All states")} open={open === "states"} onToggle={() => toggle("states")} testID="filter-states">
                    <Chips options={opts(US_STATES)} value={f.states} onChange={(v) => set({ states: v })} testID="filter-state" />
                  </Dropdown>
                </View>
              ) : null}
              {data.hometownState && !f.states.length ? (
                <View style={s.switchRow}>
                  <Text style={s.switchTxt}>Show people from my state ({data.hometownState})</Text>
                  <Switch value={f.includeMyState} onValueChange={(v) => set({ includeMyState: v })} trackColor={{ true: GOLD, false: "rgba(255,255,255,0.2)" }} thumbColor="#fff" {...({ activeThumbColor: "#fff" } as object)} testID="filter-my-state" />
                </View>
              ) : null}
            </Section>
            <Section title="Relationship goals" hint={f.goals.length ? `${f.goals.length} selected` : "Any"} testID="filter-goals">
              <Chips options={GOALS} value={f.goals} onChange={(v) => set({ goals: v })} testID="filter-goal" />
            </Section>

            <View style={s.premiumHead}>
              <Crown size={16} color={GOLD} />
              <Text style={s.premiumTitle}>Unlimited filters</Text>
            </View>
            {isPaid ? (
              <>
                <Section title="Clan" hint={any(f.clans)} testID="filter-clan">
                  <Dropdown summary={any(f.clans, "Any clan")} open={open === "clan"} onToggle={() => toggle("clan")} testID="filter-clan-dropdown">
                    <Chips options={opts(CLANS)} value={f.clans} onChange={(v) => set({ clans: v })} testID="filter-clan-opt" />
                  </Dropdown>
                </Section>
                <Section title="Religion" testID="filter-religion">
                  <Chips options={RELIGIONS.map((o) => ({ id: o.id, label: o.title }))} value={f.religions} onChange={(v) => set({ religions: v })} testID="filter-religion-opt" />
                </Section>
                <Section title="Education" testID="filter-education">
                  <Chips options={opts(EDUCATIONS)} value={f.educations} onChange={(v) => set({ educations: v })} testID="filter-education-opt" />
                </Section>
                <Section title="Dialect" testID="filter-dialect">
                  <Chips options={DIALECTS.map((o) => ({ id: o.id, label: o.title }))} value={f.dialects} onChange={(v) => set({ dialects: v })} testID="filter-dialect-opt" />
                </Section>
              </>
            ) : (
              <View style={{ paddingTop: 6 }}>
                {["Clan", "Religion", "Education", "Dialect"].map((t) => <LockedRow key={t} title={t} onPress={upgrade} testID={`filter-locked-${t.toLowerCase()}`} />)}
                <TouchableOpacity onPress={upgrade} style={s.unlock} testID="filter-unlock"><Text style={s.unlockTxt}>Unlock with Unlimited</Text></TouchableOpacity>
              </View>
            )}
          </ScrollView>
          <View style={s.footer}>
            <TouchableOpacity onPress={reset} style={s.resetBtn} testID="filter-reset"><Text style={s.resetTxt}>Reset</Text></TouchableOpacity>
            <TouchableOpacity onPress={apply} style={s.applyBtn} testID="filter-apply"><Text style={s.applyTxt}>Show matches</Text></TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end", alignItems: "center" },
  sheet: { width: "100%", maxWidth: 560, height: "90%", backgroundColor: "#12071f", borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: "rgba(212,168,67,0.45)", overflow: "hidden", ...(Platform.OS === "web" ? { boxShadow: "0 -20px 60px rgba(0,0,0,0.6)" } as object : {}) },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, paddingTop: 20, paddingBottom: 12 },
  headLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { color: "#FFF", fontSize: 24, fontWeight: "800", letterSpacing: 0.3 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16, gap: 12 },
  switchTxt: { color: "rgba(255,255,255,0.85)", fontSize: 14, flex: 1 },
  premiumHead: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 26, marginBottom: 4 },
  premiumTitle: { color: GOLD, fontSize: 16, fontWeight: "800", letterSpacing: 0.4 },
  unlock: { marginTop: 6, borderRadius: 999, borderWidth: 1, borderColor: GOLD, paddingVertical: 13, alignItems: "center" },
  unlockTxt: { color: GOLD, fontSize: 15, fontWeight: "800" },
  footer: { flexDirection: "row", gap: 12, paddingHorizontal: 22, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(212,168,67,0.3)" },
  resetBtn: { flex: 1, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", paddingVertical: 15, alignItems: "center" },
  resetTxt: { color: "#FFF", fontSize: 15, fontWeight: "700" },
  applyBtn: { flex: 2, borderRadius: 999, backgroundColor: GOLD, paddingVertical: 15, alignItems: "center" },
  applyTxt: { color: "#1a1404", fontSize: 15, fontWeight: "800" },
});
