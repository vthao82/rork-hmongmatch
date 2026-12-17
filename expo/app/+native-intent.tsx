import AsyncStorage from "@react-native-async-storage/async-storage";

// Runs on every app open, so keep it instant: only invite links do any work.
export function redirectSystemPath(args: { path: string; initial: boolean }) {
  const path = args.path ?? "";
  const m = /join\/([A-Za-z0-9]{4,12})/.exec(path);
  if (m) return AsyncStorage.setItem("pendingInviteCode", m[1].toUpperCase()).then(() => "/", () => "/");
  // Apple sign-in (Android) returns here; lib/appleSignIn finishes the sign-in, so show a loader instead of "page not found"
  if (path.includes("apple-auth")) return "/auth-callback";
  return args.initial ? "/" : path;
}
