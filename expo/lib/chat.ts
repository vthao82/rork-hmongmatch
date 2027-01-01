import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  query,
  orderBy,
  limit as fbLimit,
  limitToLast, where,
  onSnapshot,
  addDoc,
  setDoc,
  deleteField,
  serverTimestamp,
  updateDoc,
  arrayUnion,
  type Timestamp,
  type DocumentData,
} from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useMyMatches } from "@/lib/discoverProfiles";
import { uploadPhotoAsync, newPhotoId } from "@/lib/photoUpload";
import { useUid } from "@/lib/useUid";

/** Deterministic match id for two users (sorted, joined by `_`). */
export function getMatchId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join("_");
}

export type ChatMessage = {
  id: string;
  senderId: string;
  text: string;
  createdAt: number | null; // ms timestamp, may be null while server resolves
  read: boolean;
  image?: { url: string; width: number; height: number } | null;
  reactions: Record<string, string>;
};

function tsToMs(t: unknown): number | null {
  if (!t) return null;
  // Firestore Timestamp has .toMillis()
  const ts = t as Timestamp;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  return null;
}

function rowToMessage(id: string, row: DocumentData, myUid: string): ChatMessage {
  const readBy: string[] = Array.isArray(row.readBy) ? (row.readBy as string[]) : [];
  return {
    id,
    senderId: (row.senderId as string) ?? "",
    text: (row.text as string) ?? "",
    createdAt: tsToMs(row.createdAt),
    read: readBy.includes(myUid),
    image: typeof row.imageUrl === "string"
      ? { url: row.imageUrl as string, width: Number(row.imageW) || 3, height: Number(row.imageH) || 4 }
      : null,
    reactions: row.reactions && typeof row.reactions === "object" ? (row.reactions as Record<string, string>) : {},
  };
}

/** Conversations I deleted "just for me": otherUid -> time deleted (ms). Newer messages bring the chat back. */
export function useHiddenChats(): Record<string, number> {
  const uid = useUid();
  const [map, setMap] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(doc(db, "users", uid, "private", "hiddenChats"), (s) => setMap((s.data() as Record<string, number>) ?? {}), () => {});
  }, [uid]);
  return map;
}

export async function hideChat(otherUid: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await setDoc(doc(db, "users", uid, "private", "hiddenChats"), { [otherUid]: Date.now() }, { merge: true });
}

/** Subscribe to messages for a chat (between current user and otherUid). */
export function useChatMessages(otherUid: string | undefined | null) {
  const me = auth.currentUser;
  const matchId = me && otherUid ? getMatchId(me.uid, otherUid) : null;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(!!matchId);
  const [windowSize, setWindowSize] = useState(100);
  const [hasOlder, setHasOlder] = useState(false);
  useEffect(() => { setWindowSize(100); setMessages([]); setHasOlder(false); }, [matchId]);
  const hiddenAt = useHiddenChats()[otherUid ?? ""] ?? 0;

  useEffect(() => {
    if (!matchId || !me) {
      setMessages([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, "matches", matchId, "messages"),
      orderBy("createdAt", "asc"),
      limitToLast(windowSize + 1)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatMessage[] = [];
        snap.forEach((d) => list.push(rowToMessage(d.id, d.data(), me.uid)));
        setHasOlder(list.length > windowSize);
        setMessages(list.slice(-windowSize));
        setLoading(false);
      },
      (err) => {
        console.log("[useChatMessages] error", err);
        setMessages([]);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [matchId, me?.uid, windowSize]);

  const visible = useMemo(() => (hiddenAt ? messages.filter((m) => m.createdAt === null || m.createdAt > hiddenAt) : messages), [messages, hiddenAt]);
  return { messages: visible, matchId, loading, hasOlder: hasOlder && visible.length === messages.length,
    loadOlder: () => { if (!loading && hasOlder) setWindowSize(n => n + 100); } };
}

/** Send a message to the chat with `otherUid`. */
export async function sendChatMessage(
  otherUid: string,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  const me = auth.currentUser;
  if (!me) return { ok: false, error: "Not signed in" };
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "Empty message" };
  try {
    const matchId = getMatchId(me.uid, otherUid);
    // Ensure the conversation doc exists (paid direct messages) so the recipient sees the thread.
    await setDoc(
      doc(db, "matches", matchId),
      { userIds: [me.uid, otherUid].sort(), lastMessageAt: serverTimestamp() },
      { merge: true }
    );
    await addDoc(collection(db, "matches", matchId, "messages"), {
      senderId: me.uid,
      text: trimmed,
      createdAt: serverTimestamp(),
      readBy: [me.uid],
    });
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Send failed";
    console.log("[sendChatMessage] error", e);
    return { ok: false, error: msg };
  }
}

/** Upload a photo and send it as a chat message. */
export async function sendChatPhoto(
  otherUid: string,
  photo: { uri: string; width: number; height: number }
): Promise<{ ok: boolean; error?: string }> {
  const me = auth.currentUser;
  if (!me) return { ok: false, error: "Not signed in" };
  try {
    const matchId = getMatchId(me.uid, otherUid);
    await setDoc(
      doc(db, "matches", matchId),
      { userIds: [me.uid, otherUid].sort(), lastMessageAt: serverTimestamp() },
      { merge: true }
    );
    const url = await uploadPhotoAsync(me.uid, photo.uri, `chat-${matchId}-${newPhotoId()}`);
    await addDoc(collection(db, "matches", matchId, "messages"), {
      senderId: me.uid,
      text: "",
      imageUrl: url,
      imageW: photo.width || 3,
      imageH: photo.height || 4,
      createdAt: serverTimestamp(),
      readBy: [me.uid],
    });
    return { ok: true };
  } catch (e) {
    console.log("[sendChatPhoto] error", e);
    return { ok: false, error: e instanceof Error ? e.message : "Send failed" };
  }
}

export const REACTIONS = ["❤️", "😂", "😮", "😢", "👍", "🔥"];

/** Set (or clear with null) my reaction on a message. */
export async function setMessageReaction(otherUid: string, messageId: string, emoji: string | null): Promise<void> {
  const me = auth.currentUser;
  if (!me) return;
  const ref = doc(db, "matches", getMatchId(me.uid, otherUid), "messages", messageId);
  await updateDoc(ref, { [`reactions.${me.uid}`]: emoji ?? deleteField() }).catch((e) => console.log("[reaction] error", e));
}

/** Mark a message as read by the current user. Best-effort, non-blocking. */
export async function markMessageRead(matchId: string, messageId: string): Promise<void> {
  const me = auth.currentUser;
  if (!me) return;
  try {
    await updateDoc(doc(db, "matches", matchId, "messages", messageId), {
      readBy: arrayUnion(me.uid),
    });
  } catch (e) {
    console.log("[markMessageRead] error", e);
  }
}

export type ChatThread = {
  otherUid: string;
  matchId: string;
  lastMessage: string | null;
  lastMessageAt: number | null;
  unreadCount: number;
};

/**
 * For every match, subscribe to the latest message to build a chat-list summary.
 * Returns one row per match (other user).
 */
export function useChatThreads(): { threads: ChatThread[]; loading: boolean } {
  const me = auth.currentUser;
  const { matchIds, matches, loading: loadingMatches } = useMyMatches();
  const hidden = useHiddenChats();
  const [byOther, setByOther] = useState<Record<string, ChatThread>>({});

  // Reset map when match list changes (to drop stale entries)
  useEffect(() => {
    setByOther((prev) => {
      const next: Record<string, ChatThread> = {};
      matchIds.forEach((other) => {
        next[other] =
          prev[other] ?? {
            otherUid: other,
            matchId: me ? getMatchId(me.uid, other) : "",
            lastMessage: null,
            lastMessageAt: null,
            unreadCount: 0,
          };
      });
      return next;
    });
  }, [matchIds.join("|"), me?.uid]);

  useEffect(() => {
    if (!me || matchIds.length === 0) return;
    const unsubs: Array<() => void> = [];
    matchIds.forEach((other) => {
      const matchId = getMatchId(me.uid, other);
      const q = query(
        collection(db, "matches", matchId, "messages"),
        orderBy("createdAt", "desc"),
        fbLimit(1)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          let lastMessage: string | null = null;
          let lastMessageAt: number | null = null;
          // The preview and unread count update independently.
          const latest = snap.docs[0];
          if (latest) {
            const msg = rowToMessage(latest.id, latest.data(), me.uid);
            lastMessage = msg.image ? (msg.senderId === me.uid ? "You sent a photo" : "Sent a photo") : msg.text;
            // Just-sent messages have no server time yet: treat as now so they jump to the top
            lastMessageAt = msg.createdAt ?? Date.now();
          }
          setByOther((prev) => ({
            ...prev,
            [other]: {
              otherUid: other,
              matchId,
              lastMessage,
              lastMessageAt,
              unreadCount: prev[other]?.unreadCount ?? 0,
            },
          }));
        },
        (err) => console.log("[useChatThreads] err", err)
      );
      // A new message starts with only its sender in readBy. Reading adds the recipient.
      const unreadQuery = query(collection(db, "matches", matchId, "messages"), where("readBy", "==", [other]));
      unsubs.push(unsub, onSnapshot(unreadQuery, snap => {
        const cutoff = hidden[other] ?? 0;
        const unreadCount = snap.docs.filter(d => {
          const m = rowToMessage(d.id, d.data(), me.uid);
          return m.senderId === other && (!cutoff || m.createdAt === null || m.createdAt > cutoff);
        }).length;
        setByOther(prev => prev[other] ? { ...prev, [other]: { ...prev[other], unreadCount } } : prev);
      }, err => console.log("[unread]", err)));
    });
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [matchIds.join("|"), me?.uid, hidden]);

  const threads = useMemo(() => {
    const matchedAt: Record<string, number> = {};
    matches.forEach((m) => { matchedAt[m.otherId] = m.createdAt ?? 0; });
    const when = (t: ChatThread) => t.lastMessageAt ?? matchedAt[t.otherUid] ?? 0;
    // Newest conversation first; chats I deleted stay hidden until a newer message arrives
    return Object.values(byOther)
      .filter((t) => !hidden[t.otherUid] || (t.lastMessageAt ?? 0) > hidden[t.otherUid])
      .sort((a, b) => when(b) - when(a));
  }, [byOther, matches, hidden]);

  return { threads, loading: loadingMatches };
}

/** Format a ms timestamp as a short relative label (Just now / 5m / 2h / Mon / Mar 12). */
export function formatRelative(ms: number | null | undefined): string {
  if (!ms) return "";
  const diff = Date.now() - ms;
  if (diff < 60_000) return "Just now";
  if (diff < 60 * 60_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 24 * 60 * 60_000) return `${Math.floor(diff / (60 * 60_000))}h`;
  const d = new Date(ms);
  if (diff < 7 * 24 * 60 * 60_000) {
    return d.toLocaleDateString(undefined, { weekday: "short" });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
