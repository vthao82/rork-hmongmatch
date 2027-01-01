import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity, FlatList, Modal, Alert, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { MessageSquarePlus, Search, X as XIcon, Trash2 } from "lucide-react-native";
import Colors from "@/constants/colors";
import HmongMatchHeader from "@/components/HmongMatchHeader";
import RedBackground from "@/components/RedBackground";
import { profiles as mockProfiles } from "@/mocks/profiles";
import { useAllProfiles, useMyMatches } from "@/lib/discoverProfiles";
import { useChatThreads, formatRelative, hideChat, type ChatThread } from "@/lib/chat";
import { useT } from "@/providers/LanguageProvider";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useWideWeb } from "@/lib/webSetup";
import { ChatConversation } from "@/app/chat/[id]";

type Row = {
  otherUid: string;
  name: string;
  age: number;
  photo: string | null;
  verified: boolean;
  isOnline: boolean;
  lastMessage: string;
  timeLabel: string;
  unreadCount: number;
  lastMessageAt: number;
};

const DELETED_MEMBER = { id: "", name: "Deleted member", age: 0, photos: [] as string[], verified: false, isOnline: false };

function profileForThread(
  thread: ChatThread,
  liveById: Record<string, { id: string; name: string; age: number; photos: string[]; verified: boolean; isOnline: boolean }>
) {
  const live = liveById[thread.otherUid];
  if (live) return live;
  return mockProfiles.find((p) => p.id === thread.otherUid) ?? null;
}

export default function ChatTab() {
  const ins = useSafeAreaInsets();
  const router = useRouter();
  const t = useT();
  const { threads } = useChatThreads();
  const { deletedIds, matchIds } = useMyMatches();
  const { byId: liveById } = useAllProfiles(matchIds);
  const [q, setQ] = useState<string>("");
  const [newOpen, setNewOpen] = useState<boolean>(false);
  const wide = useWideWeb();
  const [sel, setSel] = useState<string | null>(null);

  const rows = useMemo<Row[]>(() => {
    const list: Row[] = [];
    for (const thread of threads) {
      const found = profileForThread(thread, liveById as Record<string, { id: string; name: string; age: number; photos: string[]; verified: boolean; isOnline: boolean }>);
      const profile = found ?? (deletedIds.has(thread.otherUid) && thread.lastMessage ? DELETED_MEMBER : null);
      if (!profile) continue;
      list.push({
        otherUid: thread.otherUid,
        name: profile.name,
        age: profile.age,
        photo: profile.photos?.[0] ?? null,
        verified: !!profile.verified,
        isOnline: !!profile.isOnline,
        lastMessage: thread.lastMessage ?? t("sayHello"),
        timeLabel: formatRelative(thread.lastMessageAt),
        unreadCount: thread.unreadCount,
        lastMessageAt: thread.lastMessageAt ?? 0,
      });
    }
    return list;
  }, [threads, liveById, t, deletedIds]);

  // Every match (including chats I deleted) can be messaged from "New message"
  const matchesWithoutThread = useMemo(() => {
    return matchIds
      .map((id) => profileForThread({ otherUid: id } as ChatThread, liveById as Record<string, { id: string; name: string; age: number; photos: string[]; verified: boolean; isOnline: boolean }>))
      .filter((p): p is NonNullable<typeof p> => !!p);
  }, [matchIds, liveById]);

  const filtered = useMemo<Row[]>(() => {
    if (!q.trim()) return rows;
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => r.name.toLowerCase().includes(needle));
  }, [q, rows]);

  // Desktop: list on the left, the chosen (or latest) conversation on the right
  const active = wide ? (sel && rows.some((r) => r.otherUid === sel) ? sel : rows[0]?.otherUid ?? sel) : null;
  const openChat = (uid: string) => (wide ? setSel(uid) : router.push(`/chat/${uid}`));
  const askDelete = (item: Row) => Alert.alert(
    "Delete conversation?",
    `This removes your chat with ${item.name} from your list. ${item.name} won't be told and can still see it. If either of you sends a new message, the chat comes back.`,
    [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => { if (sel === item.otherUid) setSel(null); void hideChat(item.otherUid); } }]
  );

  const listPane = (
    <View style={[s.ct, { paddingTop: ins.top }, wide && s.listWide]}>
      <RedBackground />
      <HmongMatchHeader right={
        <TouchableOpacity onPress={() => setNewOpen(true)} testID="new-message-btn" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <View style={{ position: "relative" }}>
            <MessageSquarePlus size={24} color={Colors.dark.text} />
            <View style={s.redDot} />
          </View>
        </TouchableOpacity>
      } />
      <View style={s.searchWrap}>
        <Search size={18} color="rgba(255,255,255,0.45)" />
        <TextInput
          style={s.search}
          value={q}
          onChangeText={setQ}
          placeholder={t("searchMatches", { n: rows.length })}
          placeholderTextColor="rgba(255,255,255,0.45)"
          testID="chat-search"
        />
      </View>

      {rows.length > 0 && Platform.OS !== "web" ? <Text style={s.hint}>Press and hold a chat to delete it</Text> : null}
      {filtered.length === 0 ? (
        <View style={s.empty}>
          <View style={s.cardsIcon}>
            <View style={s.cardBack} />
            <View style={s.cardFront}>
              <View style={s.likeStamp}>
                <Text style={s.likeText}>LIKE</Text>
              </View>
            </View>
          </View>
          <Text style={s.title}>{t("getSwiping")}</Text>
          <Text style={s.sub}>{t("getSwipingSub")}</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={i => i.otherUid}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={[s.row, item.otherUid === active && s.rowActive]} onPress={() => openChat(item.otherUid)} onLongPress={() => askDelete(item)} delayLongPress={400} testID={`conv-${item.otherUid}`} activeOpacity={0.75}>
              <TouchableOpacity style={{ position: "relative" }} onPress={() => { if (!deletedIds.has(item.otherUid)) router.push(`/user/${item.otherUid}`); }} testID={`conv-avatar-${item.otherUid}`}>
                {item.photo ? (
                  <Image source={{ uri: item.photo }} style={s.avatar} contentFit="cover" contentPosition="top" />
                ) : (
                  <View style={s.avatar} />
                )}
                {item.isOnline && <View style={s.onlineDot} />}
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <View style={s.rowTop}>
                  <View style={s.nameRow}>
                    <Text style={s.name}>{item.name}</Text>
                    <VerifiedBadge verified={item.verified} size={14} />
                  </View>
                  <Text style={s.time}>{item.timeLabel}</Text>
                </View>
                <View style={s.rowBottom}>
                  <Text style={[s.preview, item.unreadCount > 0 && s.previewUnread]} numberOfLines={1}>{item.lastMessage}</Text>
                  {item.unreadCount > 0 && <View style={s.unread}><Text style={s.unreadTxt}>{item.unreadCount}</Text></View>}
                </View>
              </View>
              {Platform.OS === "web" ? (
                <TouchableOpacity onPress={() => askDelete(item)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} testID={`conv-delete-${item.otherUid}`}>
                  <Trash2 size={17} color="rgba(255,255,255,0.45)" />
                </TouchableOpacity>
              ) : null}
            </TouchableOpacity>
          )}
        />
      )}

      <Modal visible={newOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setNewOpen(false)}>
        <View style={s.modal}>
          <View style={s.modalHead}>
            <TouchableOpacity onPress={() => setNewOpen(false)} testID="close-new"><XIcon size={24} color="#FFF" /></TouchableOpacity>
            <Text style={s.modalTitle}>{t("newMessage")}</Text>
            <View style={{ width: 24 }} />
          </View>
          <Text style={s.modalSub}>{t("chooseMatch")}</Text>
          <FlatList
            data={matchesWithoutThread}
            keyExtractor={i => i.id}
            contentContainerStyle={{ padding: 16 }}
            renderItem={({ item }) => (
              <TouchableOpacity style={s.matchRow} onPress={() => { setNewOpen(false); openChat(item.id); }} testID={`new-${item.id}`}>
                <Image source={{ uri: item.photos[0] }} style={s.avatar} contentFit="cover" contentPosition="top" />
                <View style={{ flex: 1 }}>
                  <View style={s.nameRow}>
                    <Text style={s.name}>{item.name}, {item.age}</Text>
                    <VerifiedBadge verified={!!item.verified} size={14} />
                  </View>
                  <Text style={s.matchedAt}>{t("matched", { when: "recently" })}</Text>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={s.noMatches}>{t("noMatchesYet")}</Text>}
          />
        </View>
      </Modal>
    </View>
  );

  if (!wide) return listPane;
  return (
    <View style={s.split} testID="chat-split-view">
      {listPane}
      <View style={s.pane} testID="chat-split-pane">
        {active ? (
          <ChatConversation key={active} id={active} embedded onClose={() => setSel(null)} />
        ) : (
          <View style={s.paneEmpty}><Text style={s.paneEmptyTxt}>{t("getSwipingSub")}</Text></View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hint: { color: "rgba(255,255,255,0.4)", fontSize: 11, marginHorizontal: 20, marginTop: 6 },
  ct: { flex: 1, backgroundColor: "transparent" },
  redDot: { position: "absolute", top: -2, right: -2, width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary },
  searchWrap: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 20, marginTop: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.15)" },
  search: { flex: 1, color: "#FFF", fontSize: 16 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 },
  cardsIcon: { width: 140, height: 170, marginBottom: 24 },
  cardBack: { position: "absolute", left: 10, top: 14, width: 110, height: 148, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.18)" },
  cardFront: { position: "absolute", left: 26, top: 0, width: 110, height: 148, borderRadius: 14, borderWidth: 2, borderColor: Colors.like, backgroundColor: "rgba(47,192,113,0.1)", transform: [{ rotate: "6deg" }], alignItems: "center", justifyContent: "center" },
  likeStamp: { borderWidth: 2, borderColor: Colors.like, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: "rgba(47,192,113,0.2)" },
  likeText: { color: Colors.like, fontSize: 16, fontWeight: "800" as const, letterSpacing: 1 },
  title: { color: "rgba(255,255,255,0.7)", fontSize: 22, fontWeight: "700" as const, marginBottom: 10 },
  sub: { color: "rgba(255,255,255,0.55)", fontSize: 15, textAlign: "center", lineHeight: 22 },
  split: { flex: 1, flexDirection: "row" },
  listWide: { width: 380, flexGrow: 0, flexShrink: 0, flexBasis: 380, borderRightWidth: 1, borderRightColor: "rgba(232,194,122,0.2)" },
  pane: { flex: 1, minWidth: 0, backgroundColor: "#FFF" },
  paneEmpty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  paneEmptyTxt: { color: Colors.textSecondary, fontSize: 15, textAlign: "center" },
  rowActive: { backgroundColor: "rgba(232,194,122,0.14)", borderRadius: 14, paddingHorizontal: 8, marginHorizontal: -8 },
  row: { flexDirection: "row", gap: 12, paddingVertical: 12, alignItems: "center", borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.08)" },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#222" },
  onlineDot: { position: "absolute", bottom: 2, right: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.online, borderWidth: 2, borderColor: "#190614" },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowBottom: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  name: { color: "#FFF", fontSize: 16, fontWeight: "700" as const },
  time: { color: "rgba(255,255,255,0.5)", fontSize: 12 },
  preview: { flex: 1, color: "rgba(255,255,255,0.6)", fontSize: 13 },
  previewUnread: { color: "#FFF", fontWeight: "600" as const },
  unread: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  unreadTxt: { color: "#FFF", fontSize: 11, fontWeight: "800" as const },
  modal: { flex: 1, backgroundColor: "#0b0b0b" },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.08)" },
  modalTitle: { color: "#FFF", fontSize: 17, fontWeight: "700" as const },
  modalSub: { color: "rgba(255,255,255,0.6)", fontSize: 13, paddingHorizontal: 16, paddingTop: 12 },
  matchRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" },
  matchedAt: { color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 2 },
  noMatches: { color: "rgba(255,255,255,0.55)", fontSize: 14, textAlign: "center" as const, marginTop: 40 },
});
