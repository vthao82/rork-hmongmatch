import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, TextInput, Animated, Easing } from "react-native";
import { router } from "expo-router";
import Colors from "@/constants/colors";
import OnboardingScreen from "@/components/onboarding/OnboardingScreen";
import PillButton from "@/components/onboarding/PillButton";
import { useOnboarding } from "@/providers/OnboardingProvider";
import { useT } from "@/providers/LanguageProvider";

function format(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 8);
  const m = d.slice(0, 2);
  const day = d.slice(2, 4);
  const y = d.slice(4, 8);
  let out = m;
  if (d.length >= 3) out += "/" + day;
  if (d.length >= 5) out += "/" + y;
  return out;
}

// Real calendar date, not in the future, not before 1920
function parseDate(v: string): Date | null {
  const d = v.replace(/\D/g, "");
  if (d.length !== 8) return null;
  const m = parseInt(d.slice(0, 2), 10), day = parseInt(d.slice(2, 4), 10), y = parseInt(d.slice(4, 8), 10);
  const dt = new Date(y, m - 1, day);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== day) return null;
  if (y < 1920 || dt > new Date()) return null;
  return dt;
}

function ageOn(dob: Date, now = new Date()): number {
  let age = now.getFullYear() - dob.getFullYear();
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age--;
  return age;
}

export default function BirthdayScreen() {
  const { update } = useOnboarding();
  const t = useT();
  const [v, setV] = useState<string>("");
  const cursor = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(cursor, { toValue: 0, duration: 500, useNativeDriver: true, easing: Easing.linear }),
        Animated.timing(cursor, { toValue: 1, duration: 500, useNativeDriver: true, easing: Easing.linear }),
      ])
    ).start();
  }, [cursor]);

  const formatted = useMemo(() => format(v), [v]);
  const dob = parseDate(formatted);
  const complete = formatted.replace(/\D/g, "").length === 8;
  const underage = !!dob && ageOn(dob) < 18;
  const ok = !!dob && !underage;

  const onNext = () => {
    update({ birthday: formatted });
    router.push("/(auth)/gender");
  };

  return (
    <OnboardingScreen
      step={3}
      total={19}
      footer={<PillButton label={t("next")} onPress={onNext} disabled={!ok} variant="light" testID="bday-next" />}
    >
      <Text style={s.head}>{t("bdayQ")}</Text>
      <View style={s.row}>
        <TextInput
          style={s.input}
          value={formatted}
          onChangeText={(t) => setV(t)}
          placeholder="MM/DD/YYYY"
          placeholderTextColor="rgba(245,240,235,0.22)"
          keyboardType="number-pad"
          maxLength={10}
          autoFocus
          testID="bday-input"
        />
        {!formatted && <Animated.View style={[s.cursor, { opacity: cursor }]} pointerEvents="none" />}
      </View>
      <View style={s.line} />
      {complete && !dob && <Text style={s.err} testID="bday-invalid">Please enter a real date as MM/DD/YYYY.</Text>}
      {underage && (
        <Text style={s.err} testID="bday-underage">You must be at least 18 years old to use Hmong Date. Sorry, you can't create an account.</Text>
      )}
      <Text style={s.note}>{t("bdayNote")}</Text>
    </OnboardingScreen>
  );
}

const s = StyleSheet.create({
  head: { fontSize: 30, fontWeight: "800" as const, color: Colors.dark.text, letterSpacing: -0.5, marginTop: 10 },
  row: { marginTop: 40, flexDirection: "row" },
  input: { fontSize: 34, fontWeight: "700" as const, color: Colors.dark.text, letterSpacing: 1, flex: 1, paddingVertical: 6 },
  cursor: { position: "absolute", left: 2, bottom: 12, width: 2, height: 36, backgroundColor: Colors.crimson },
  line: { height: 2, backgroundColor: Colors.crimson, marginTop: 4, borderRadius: 1 },
  err: { color: "#FF8A8A", fontSize: 14, fontWeight: "600" as const, marginTop: 14, lineHeight: 20 },
  note: { color: Colors.dark.textDim, fontSize: 13, marginTop: 14 },
});
