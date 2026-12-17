import { savePendingInvite } from "@/lib/invite";

export async function redirectSystemPath(args: { path: string; initial: boolean }) {
  // Invite links (…/join/CODE) save the code, then open the app normally
  const m = /join\/([A-Za-z0-9]{4,12})/.exec(args.path ?? "");
  if (m) { await savePendingInvite(m[1]); return "/"; }
  // Apple sign-in (Android) returns here; the sign-in itself is finished by lib/appleSignIn, so show a loader instead of "page not found"
  if (/apple-auth/.test(args.path ?? "")) return "/auth-callback";
  return args.initial ? "/" : args.path;
}
