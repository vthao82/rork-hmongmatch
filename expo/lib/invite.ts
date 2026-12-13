import { useEffect, useState } from "react";
import { Share } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/providers/AuthProvider";

export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.hmongdate.app";
export const FRIENDS_PER_REWARD = 3;

const PENDING_KEY = "pendingInviteCode";
export const inviteLink = (code: string) => `https://hmongdate.com/join/${encodeURIComponent(code)}`;
const clean = (c: string) => c.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);

/** Remember a code from an invite link until the person reaches the invite-code step. */
export async function savePendingInvite(code: string): Promise<void> {
  const c = clean(code);
  if (c.length >= 4) await AsyncStorage.setItem(PENDING_KEY, c).catch(() => {});
}
export async function getPendingInvite(): Promise<string | null> {
  return AsyncStorage.getItem(PENDING_KEY).catch(() => null);
}

export async function shareInvite(code?: string | null): Promise<void> {
  // The link carries the code, so friends don't have to type it
  const link = code ? inviteLink(code) : "https://hmongdate.com";
  const message = `Join me on Hmong Date — the dating app made for Hmong singles. Sign up with my link and my invite code is added for you: ${link}${code ? ` (code ${code})` : ""}`;
  try {
    await Share.share({ title: "Join me on Hmong Date", message, url: link });
  } catch (e) {
    console.log("[invite] share failed", e);
  }
}

/** My invite code and how many friends have joined with it (tracked by the server). */
export function useMyReferral(): { code: string | null; count: number; rewardUntil: number } {
  const { user } = useAuth();
  const [state, setState] = useState<{ code: string | null; count: number; rewardUntil: number }>({ code: null, count: 0, rewardUntil: 0 });
  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, "users", user.uid), (s) => {
      const d = s.data() ?? {};
      setState({
        code: typeof d.inviteCode === "string" ? d.inviteCode : null,
        count: typeof d.referralCount === "number" ? d.referralCount : 0,
        rewardUntil: typeof d.referralUnlimitedUntil?.toMillis === "function" ? d.referralUnlimitedUntil.toMillis() : 0,
      });
    }, () => {});
  }, [user?.uid]);
  return state;
}
