import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Lock, Minus, Plus, ChevronDown, ChevronUp } from "lucide-react-native";
import Colors from "@/constants/colors";

export const GOLD = Colors.gold;

export function Section({ title, hint, children, testID }: { title: string; hint?: string; children: React.ReactNode; testID?: string }) {
  return (
    <View style={s.section} testID={testID}>
      <View style={s.sectionHead}>
        <Text style={s.sectionTitle}>{title}</Text>
        {hint ? <Text style={s.hint} numberOfLines={1}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export type Opt = { id: string; label: string };

/** Multi-select pills. Empty selection = "Any". */
export function Chips({ options, value, onChange, single, testID }: { options: Opt[]; value: string[]; onChange: (v: string[]) => void; single?: boolean; testID: string }) {
  const toggle = (id: string) => {
    if (single) return onChange(value[0] === id ? [] : [id]);
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  };
  return (
    <View style={s.chips}>
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <TouchableOpacity key={o.id} onPress={() => toggle(o.id)} style={[s.chip, on && s.chipOn]} activeOpacity={0.8} testID={`${testID}-${o.id}`}>
            <Text style={[s.chipTxt, on && s.chipTxtOn]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function Stepper({ label, value, min, max, onChange, testID }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; testID: string }) {
  return (
    <View style={s.stepper}>
      <Text style={s.stepLabel}>{label}</Text>
      <View style={s.stepRow}>
        <TouchableOpacity onPress={() => onChange(Math.max(min, value - 1))} style={s.stepBtn} testID={`${testID}-minus`} hitSlop={8}><Minus size={16} color={GOLD} /></TouchableOpacity>
        <Text style={s.stepVal} testID={`${testID}-value`}>{value}{value === 99 ? "+" : ""}</Text>
        <TouchableOpacity onPress={() => onChange(Math.min(max, value + 1))} style={s.stepBtn} testID={`${testID}-plus`} hitSlop={8}><Plus size={16} color={GOLD} /></TouchableOpacity>
      </View>
    </View>
  );
}

/** Collapsible row that reveals a chip list (used as a dropdown). */
export function Dropdown({ summary, open, onToggle, children, testID }: { summary: string; open: boolean; onToggle: () => void; children: React.ReactNode; testID: string }) {
  return (
    <View>
      <TouchableOpacity onPress={onToggle} style={s.dropdown} activeOpacity={0.8} testID={testID}>
        <Text style={s.dropTxt} numberOfLines={1}>{summary}</Text>
        {open ? <ChevronUp size={18} color={GOLD} /> : <ChevronDown size={18} color={GOLD} />}
      </TouchableOpacity>
      {open ? <View style={{ marginTop: 12 }}>{children}</View> : null}
    </View>
  );
}

/** Unlimited-only row for Free members: tapping opens the upgrade screen. */
export function LockedRow({ title, onPress, testID }: { title: string; onPress: () => void; testID: string }) {
  return (
    <TouchableOpacity onPress={onPress} style={s.locked} activeOpacity={0.8} testID={testID}>
      <Text style={s.lockedTxt}>{title}</Text>
      <View style={s.lockPill}><Lock size={12} color="#1a1404" /><Text style={s.lockPillTxt}>Unlimited</Text></View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  section: { paddingVertical: 20, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(212,168,67,0.25)" },
  sectionHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 14, gap: 12 },
  sectionTitle: { color: GOLD, fontSize: 12, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase" },
  hint: { color: "rgba(255,255,255,0.55)", fontSize: 12, flexShrink: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", backgroundColor: "rgba(255,255,255,0.04)" },
  chipOn: { backgroundColor: GOLD, borderColor: GOLD },
  chipTxt: { color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: "600" },
  chipTxtOn: { color: "#1a1404", fontWeight: "800" },
  stepper: { flex: 1, borderRadius: 18, borderWidth: 1, borderColor: "rgba(212,168,67,0.35)", backgroundColor: "rgba(255,255,255,0.03)", padding: 14, alignItems: "center" },
  stepLabel: { color: "rgba(255,255,255,0.6)", fontSize: 11, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 18, marginTop: 8 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: "rgba(212,168,67,0.5)", alignItems: "center", justifyContent: "center" },
  stepVal: { color: "#FFF", fontSize: 30, fontWeight: "800", minWidth: 52, textAlign: "center" },
  dropdown: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: "rgba(212,168,67,0.35)", backgroundColor: "rgba(255,255,255,0.03)" },
  dropTxt: { color: "#FFF", fontSize: 15, fontWeight: "600", flex: 1, marginRight: 10 },
  locked: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 15, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.03)", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", marginBottom: 10 },
  lockedTxt: { color: "rgba(255,255,255,0.55)", fontSize: 15, fontWeight: "600" },
  lockPill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: GOLD, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  lockPillTxt: { color: "#1a1404", fontSize: 11, fontWeight: "800" },
});
