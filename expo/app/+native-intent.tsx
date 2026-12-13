import { savePendingInvite } from "@/lib/invite";

export async function redirectSystemPath(args: { path: string; initial: boolean }) {
  // Invite links (…/join/CODE) save the code, then open the app normally
  const m = /join\/([A-Za-z0-9]{4,12})/.exec(args.path ?? "");
  if (m) { await savePendingInvite(m[1]); return "/"; }
  return args.initial ? "/" : args.path;
}
