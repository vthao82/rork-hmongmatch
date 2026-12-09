/**
 * Account deletion runs on the server (deleteMyAccount function) so everything is removed
 * together: photos, profile, likes, event RSVPs and the login. Chats stay for the other
 * person, shown from a "Deleted member".
 */
import { signOut } from "firebase/auth";
import { httpsCallable } from "firebase/functions";

import { auth, functions } from "@/lib/firebase";
import { forgetRevenueCatUser } from "@/lib/revenuecat";
import { revokeAppleIfLinked } from "@/lib/appleSignIn";

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; code: "not-signed-in" | "requires-recent-login" | "unknown" };

export async function deleteMyAccount(): Promise<DeleteAccountResult> {
  if (!auth.currentUser) return { ok: false, code: "not-signed-in" };
  await revokeAppleIfLinked();
  try {
    await httpsCallable(functions, "deleteMyAccount", { timeout: 120000 })({});
  } catch (e) {
    console.log("[delete-account]", e);
    return { ok: false, code: "unknown" };
  }
  try { await forgetRevenueCatUser(); } catch (_e) {}
  try { await signOut(auth); } catch (_e) {}
  return { ok: true };
}
