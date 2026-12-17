import React, { useEffect } from "react";
import * as SplashScreen from "expo-splash-screen";
import { View, ActivityIndicator, StyleSheet, Platform } from "react-native";
import WebLanding from "@/components/web/WebLanding";
import { Redirect } from "expo-router";
import Colors from "@/constants/colors";
import { useOnboarding } from "@/providers/OnboardingProvider";
import { useLanguage } from "@/providers/LanguageProvider";
import { useAuth } from "@/providers/AuthProvider";

export default function Index() {
  const { hydrated, completed } = useOnboarding();
  const { hydrated: langHydrated } = useLanguage();
  const { user, emailVerified } = useAuth();
  const ready = hydrated && langHydrated;
  // Keep the emblem opening screen up until we know where to go, so there's no blank wait
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) {
    return (
      <View style={s.c} testID="boot-loader">
        <ActivityIndicator color={Colors.crimson} />
      </View>
    );
  }
  // Signed-in members go straight in; everyone else goes through login, which resumes unfinished sign-ups
  if (completed && user && emailVerified) return <Redirect href="/explore" />;
  if (Platform.OS === "web" && !user) return <WebLanding />;
  return <Redirect href="/(auth)/login" />;
}

const s = StyleSheet.create({
  c: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: Colors.dark.bg },
});
