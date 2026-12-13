import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, Platform } from "react-native";

// Picks up where the native splash ends: same emblem on black, then fades away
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
      <Image source={require("@/assets/images/emblem.png")} style={s.emblem} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { backgroundColor: "#000", zIndex: 999, elevation: 999, alignItems: "center", justifyContent: "center" },
  emblem: { width: 150, height: 150 },
});
