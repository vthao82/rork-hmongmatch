import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import Colors from "@/constants/colors";
import { CATEGORY_GROUPS } from "@/constants/categories";
import { reviewCard, type SuggestedCard } from "@/lib/interestCards";
import { a } from "@/components/admin/AdminMembers";

const groupName = (id: string) => CATEGORY_GROUPS.find((g) => g.id === id)?.title ?? id;
const fail = () => Alert.alert("Couldn't update", "Please try again.");

/** Member-suggested Interest cards waiting for a decision (shown in Overview). The member gets a note either way. */
export function AdminCardRequests({ cards }: { cards: SuggestedCard[] }) {
  if (!cards.length) return null;
  return (
    <View testID="admin-requests" style={{ marginTop: 8 }}>
      {cards.map((x) => (
        <View key={x.id} style={[c.req]} testID={`admin-request-${x.id}`}>
          <View style={{ flex: 1 }}>
            <Text style={c.kicker}>CARD REQUEST</Text>
            <Text style={a.name}>{x.label}</Text>
            <Text style={a.meta}>In {groupName(x.groupId)} · approve adds it to Next update</Text>
          </View>
          <TouchableOpacity style={[c.btn, { backgroundColor: Colors.like }]} onPress={() => reviewCard(x.id, "approved").catch(fail)} testID={`admin-approve-${x.id}`}><Text style={c.btnTxt}>Approve</Text></TouchableOpacity>
          <TouchableOpacity style={[c.btn, { backgroundColor: Colors.nope }]} onPress={() => reviewCard(x.id, "rejected").catch(fail)} testID={`admin-reject-${x.id}`}><Text style={c.btnTxt}>Reject</Text></TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

function UpdateRow({ x, done }: { x: SuggestedCard; done: boolean }) {
  return (
    <View style={[a.row, { alignItems: "center" }]} testID={`${done ? "admin-archived" : "admin-update"}-${x.id}`}>
      <View style={{ flex: 1 }}><Text style={[a.name, done && { opacity: 0.6 }]}>{x.label}</Text><Text style={a.meta}>Interest card · {groupName(x.groupId)}</Text></View>
      <TouchableOpacity style={[c.btn, c.pill, !done && c.needOn]} disabled={!done} onPress={() => reviewCard(x.id, "approved").catch(fail)} testID={`admin-needadd-${x.id}`}>
        <Text style={[c.btnTxt, !done && { color: "#FFF" }]}>Need to add</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[c.btn, c.pill, done && c.addedOn]} disabled={done} onPress={() => reviewCard(x.id, "added").catch(fail)} testID={`admin-added-${x.id}`}>
        <Text style={[c.btnTxt, done && { color: Colors.indigo }]}>Added</Text>
      </TouchableOpacity>
    </View>
  );
}

/** Approved ideas to build into the next app update, plus an archive of ones already added. */
export function AdminNextUpdate({ cards, archived }: { cards: SuggestedCard[]; archived: SuggestedCard[] }) {
  return (
    <View testID="admin-updates">
      <Text style={c.help}>Approved card ideas to add in your next app update. Each one starts as <Text style={{ color: "#FFF", fontWeight: "800" }}>Need to add</Text>. After you add it to the app, tap <Text style={{ color: Colors.goldLight, fontWeight: "800" }}>Added</Text> and it moves to the Archive below.</Text>
      {cards.length ? cards.map((x) => <UpdateRow key={x.id} x={x} done={false} />) : <Text style={[c.help, { marginTop: 10 }]} testID="admin-updates-empty">Nothing to add right now.</Text>}
      <Text style={c.h}>Archive · already added ({archived.length})</Text>
      {archived.length ? archived.map((x) => <UpdateRow key={x.id} x={x} done />) : <Text style={c.help} testID="admin-archive-empty">Nothing archived yet.</Text>}
    </View>
  );
}

const c = StyleSheet.create({
  help: { color: "rgba(255,255,255,0.7)", fontSize: 14, lineHeight: 21, marginBottom: 6 },
  h: { color: "#FFF", fontSize: 16, fontWeight: "800" as const, marginTop: 28, marginBottom: 4 },
  kicker: { color: Colors.goldLight, fontSize: 10, fontWeight: "800" as const, letterSpacing: 1.2, marginBottom: 2 },
  req: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(232,194,122,0.12)", borderRadius: 14, padding: 14, marginTop: 8, borderWidth: 1, borderColor: "rgba(232,194,122,0.4)" },
  btn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pill: { borderWidth: 1, borderColor: "rgba(255,255,255,0.3)", marginLeft: 6 },
  needOn: { backgroundColor: Colors.nope, borderColor: Colors.nope },
  addedOn: { backgroundColor: Colors.gold, borderColor: Colors.gold },
  btnTxt: { color: "rgba(255,255,255,0.75)", fontWeight: "800" as const, fontSize: 13 },
});
