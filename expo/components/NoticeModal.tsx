import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Modal, TouchableOpacity } from "react-native";
import { Sparkles } from "lucide-react-native";
import { collection, doc, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import Colors from "@/constants/colors";
import { db } from "@/lib/firebase";
import { useUid } from "@/lib/useUid";

type Notice = { id: string; title: string; body: string };

/** One-time notes from the team (e.g. the answer to a card suggestion), shown until the member taps OK. */
export default function NoticeModal() {
  const uid = useUid();
  const [notices, setNotices] = useState<Notice[]>([]);
  useEffect(() => {
    if (!uid) { setNotices([]); return; }
    return onSnapshot(
      query(collection(db, "users", uid, "notices"), where("read", "==", false)),
      (snap) => setNotices(snap.docs.map((d) => ({ id: d.id, title: d.get("title") ?? "", body: d.get("body") ?? "" }))),
      () => setNotices([])
    );
  }, [uid]);
  const n = notices[0];
  if (!n || !uid) return null;
  const ok = () => {
    setNotices((l) => l.slice(1));
    updateDoc(doc(db, "users", uid, "notices", n.id), { read: true }).catch(() => {});
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={ok}>
      <View style={s.backdrop}>
        <View style={s.card} testID="notice-modal">
          <View style={s.icon}><Sparkles size={22} color={Colors.gold} /></View>
          <Text style={s.title} testID="notice-title">{n.title}</Text>
          <Text style={s.body} testID="notice-body">{n.body}</Text>
          <TouchableOpacity style={s.btn} onPress={ok} testID="notice-ok"><Text style={s.btnTxt}>OK</Text></TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 24 },
  card: { width: "100%", maxWidth: 420, backgroundColor: Colors.indigoDeep, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: "rgba(212,168,67,0.5)", alignItems: "center" },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(212,168,67,0.15)", alignItems: "center", justifyContent: "center" },
  title: { color: "#FFF", fontSize: 19, fontWeight: "800" as const, marginTop: 14, textAlign: "center" },
  body: { color: "rgba(255,255,255,0.8)", fontSize: 15, lineHeight: 22, marginTop: 8, textAlign: "center" },
  btn: { marginTop: 20, backgroundColor: Colors.gold, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 48 },
  btnTxt: { color: Colors.indigo, fontWeight: "800" as const, fontSize: 15 },
});
