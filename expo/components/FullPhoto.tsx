import React from "react";
import { View, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";

/** Shows the whole photo (never cropped) over a soft blurred copy that fills the frame. */
export function FullPhoto({ uri, style }: { uri: string; style: StyleProp<ViewStyle> }) {
  return (
    <View style={[style, { overflow: "hidden", backgroundColor: "#000" }]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.35)" }]} />
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" transition={200} />
    </View>
  );
}
