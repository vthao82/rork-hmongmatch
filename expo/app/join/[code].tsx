import React, { useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Linking, Platform, Image } from "react-native";
import { Redirect, Stack, router, useLocalSearchParams } from "expo-router";
import Colors from "@/constants/colors";
import RedBackground from "@/components/RedBackground";
import { savePendingInvite, PLAY_STORE_URL } from "@/lib/invite";
import { useAuth } from "@/providers/AuthProvider";

/** Invite link landing: hmongdate.com/join/CODE saves the friend's code for sign-up. */
export default function JoinScreen() {
  const { code: raw } = useLocalSearchParams<{ code: string }>();
  const code = String(raw ?? "").toUpperCase();
  const { user } = useAuth();
  useEffect(() => { if (code) void savePendingInvite(code); }, [code]);

  if (Platform.OS !== "web") return <Redirect href="/" />;
  return (
    <View style={s.ct} testID="join-screen">
      <Stack.Screen options={{ headerShown: false }} />
      <RedBackground />
      <View style={s.box}>
        <Image source={require("@/assets/images/emblem.png")} style={s.emblem} />
        <Text style={s.h1}>You're invited to Hmong Date</Text>
        <Text style={s.sub}>Your friend's invite code is saved and will be added for you when you sign up.</Text>
        <View style={s.codeBox}><Text style={s.code} testID="join-code">{code}</Text></View>
        {user ? (
          <TouchableOpacity style={s.cta} onPress={() => router.replace("/")} testID="join-continue"><Text style={s.ctaTxt}>Continue</Text></TouchableOpacity>
        ) : (
          <TouchableOpacity style={s.cta} onPress={() => router.replace("/(auth)/login?mode=signup")} testID="join-signup"><Text style={s.ctaTxt}>Sign up on the website</Text></TouchableOpacity>
        )}
        <TouchableOpacity style={s.ghost} onPress={() => Linking.openURL(PLAY_STORE_URL)} testID="join-google-play"><Text style={s.ghostTxt}>Get the Android app</Text></TouchableOpacity>
        <Text style={s.note}>Signing up in the app? Enter code {code} when it asks for an invite code. iPhone app coming soon.</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  ct: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: Colors.indigo },
  box: { width: "100%", maxWidth: 440, alignItems: "center" },
  emblem: { width: 90, height: 90, marginBottom: 18 },
  h1: { color: "#FFF", fontSize: 26, fontWeight: "800" as const, textAlign: "center" },
  sub: { color: "rgba(255,255,255,0.75)", fontSize: 15, lineHeight: 22, textAlign: "center", marginTop: 10 },
  codeBox: { marginTop: 22, borderWidth: 1.5, borderColor: Colors.gold, borderRadius: 16, paddingHorizontal: 26, paddingVertical: 12 },
  code: { color: Colors.goldLight, fontSize: 26, fontWeight: "800" as const, letterSpacing: 4 },
  cta: { marginTop: 26, backgroundColor: Colors.gold, borderRadius: 999, paddingVertical: 15, alignSelf: "stretch", alignItems: "center" },
  ctaTxt: { color: Colors.indigo, fontSize: 16, fontWeight: "800" as const },
  ghost: { marginTop: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.4)", borderRadius: 999, paddingVertical: 14, alignSelf: "stretch", alignItems: "center" },
  ghostTxt: { color: "#FFF", fontSize: 15, fontWeight: "700" as const },
  note: { color: "rgba(255,255,255,0.6)", fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 18 },
});
