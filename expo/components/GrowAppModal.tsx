import React from "react";
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from "react-native";
import { Sparkles } from "lucide-react-native";
import Colors from "@/constants/colors";
import InviteCard from "@/components/InviteCard";
import { WEB_DIALOG } from "@/lib/webSetup";

/** Shown once right after sign-up: we're new, please help us grow by sharing. */
export default function GrowAppModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <ScrollView contentContainerStyle={s.center} style={{ width: "100%" }}>
          <View style={[s.card, WEB_DIALOG]} testID="grow-app-modal">
            <View style={s.badge}><Sparkles size={14} color={Colors.gold} /><Text style={s.badgeTxt}>PLEASE NOTE</Text></View>
            <Text style={s.title}>Hmong Date is brand new</Text>
            <Text style={s.body} testID="grow-app-text">
              There may not be many members yet. Please help grow Hmong Date by sharing it with your single friends and family. When 3 of them join with your link, you get free Unlimited for 1 week.
            </Text>
            <View style={{ alignSelf: "stretch" }}><InviteCard /></View>
            <Text style={s.note}>You can also share anytime from your Profile tab.</Text>
            <TouchableOpacity style={s.cta} onPress={onClose} testID="grow-app-continue">
              <Text style={s.ctaTxt}>Continue</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)" },
  center: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  card: { backgroundColor: "#16060c", borderRadius: 24, padding: 24, alignItems: "center", width: "100%", borderWidth: 1, borderColor: "rgba(212,168,67,0.35)" },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(212,168,67,0.14)", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  badgeTxt: { color: Colors.gold, fontSize: 11, fontWeight: "800" as const, letterSpacing: 1.2 },
  title: { color: "#FFF", fontSize: 22, fontWeight: "800" as const, textAlign: "center" as const, marginTop: 14 },
  body: { color: "rgba(255,255,255,0.85)", fontSize: 14, lineHeight: 21, textAlign: "center" as const, marginTop: 10 },
  note: { color: "rgba(255,255,255,0.65)", fontSize: 12, textAlign: "center" as const, marginTop: 12 },
  cta: { backgroundColor: Colors.accent, paddingVertical: 14, borderRadius: 999, marginTop: 18, alignSelf: "stretch", alignItems: "center" },
  ctaTxt: { color: "#1a1404", fontSize: 14, fontWeight: "700" as const },
});
