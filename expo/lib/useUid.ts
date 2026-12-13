import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";

/** Signed-in uid that updates once Firebase finishes restoring the session (e.g. after a page reload). */
export function useUid(): string | undefined {
  const [uid, setUid] = useState<string | undefined>(auth.currentUser?.uid);
  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u?.uid)), []);
  return uid;
}
