import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import PajNtaubPattern from "@/components/onboarding/PajNtaubPattern";

// Picks up where the native splash ends: same emblem, on the app's page background, then fades away
export default function BootSplash() {
  const fade = useRef(new Animated.Value(1)).current;
  const [done, setDone] = useState(Platform.OS === "web");
  useEffect(() => {
    if (done) return;
    Animated.timing(fade, { toValue: 0, duration: 500, delay: 900, useNativeDriver: true }).start(() => setDone(true));
  }, [done, fade]);
  if (done) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.wrap, { opacity: fade }]} testID="boot-splash">
      <LinearGradient colors={[Colors.indigo, "#3c0a24", Colors.crimson]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <PajNtaubPattern opacity={0.05} />
      <Image source={require("@/assets/images/emblem.png")} style={s.emblem} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { zIndex: 999, elevation: 999, alignItems: "center", justifyContent: "center" },
  emblem: { width: 150, height: 150 },
});
