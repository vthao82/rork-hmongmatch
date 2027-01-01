import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import Colors from "@/constants/colors";
import { CATEGORY_GROUPS } from "@/constants/categories";
import { reviewCard, type SuggestedCard } from "@/lib/interestCards";
import { a } from "@/components/admin/AdminMembers";

const groupName = (id: string) => CATEGORY_GROUPS.find((g) => g.id === id)?.title ?? id;
const fail = () => Alert.alert("Couldn't update", "Please try again.");

/** Member-suggested Interest cards waiting for a decision. The member gets a note either way. */
export function AdminCardRequests({ cards }: { cards: SuggestedCard[] }) {
  if (!cards.length) return <Text style={c.help} testID="admin-requests-empty">No card requests right now. New suggestions from members show up here.</Text>;
  return (
    <View testID="admin-requests">
      <Text style={c.help}>Approve to add it to your Next update list, or reject. The member gets a note either way.</Text>
      {cards.map((x) => (
        <View key={x.id} style={[a.row, { alignItems: "center" }]} testID={`admin-request-${x.id}`}>
          <View style={{ flex: 1 }}><Text style={a.name}>{x.label}</Text><Text style={a.meta}>In {groupName(x.groupId)}</Text></View>
          <TouchableOpacity style={[c.btn, { backgroundColor: Colors.like }]} onPress={() => reviewCard(x.id, "approved").catch(fail)} testID={`admin-approve-${x.id}`}><Text style={c.btnTxt}>Approve</Text></TouchableOpacity>
          <TouchableOpacity style={[c.btn, { backgroundColor: Colors.nope }]} onPress={() => reviewCard(x.id, "rejected").catch(fail)} testID={`admin-reject-${x.id}`}><Text style={c.btnTxt}>Reject</Text></TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

/** Approved ideas to build into the next app update. */
export function AdminNextUpdate({ cards }: { cards: SuggestedCard[] }) {
  if (!cards.length) return <Text style={c.help} testID="admin-updates-empty">Nothing waiting. Approved card requests show up here so you know what to add in the next update.</Text>;
  return (
    <View testID="admin-updates">
      <Text style={c.help}>Add these Interest cards in the next update, then tap Added to clear them from this list.</Text>
      {cards.map((x) => (
        <View key={x.id} style={[a.row, { alignItems: "center" }]} testID={`admin-update-${x.id}`}>
          <View style={{ flex: 1 }}><Text style={a.name}>{x.label}</Text><Text style={a.meta}>Interest card · {groupName(x.groupId)}</Text></View>
          <TouchableOpacity style={[c.btn, { backgroundColor: Colors.gold }]} onPress={() => reviewCard(x.id, "added").catch(fail)} testID={`admin-added-${x.id}`}><Text style={[c.btnTxt, { color: Colors.indigo }]}>Added</Text></TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

const c = StyleSheet.create({
  help: { color: "rgba(255,255,255,0.7)", fontSize: 14, lineHeight: 21, marginBottom: 6 },
  btn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  btnTxt: { color: "#FFF", fontWeight: "800" as const, fontSize: 13 },
});
