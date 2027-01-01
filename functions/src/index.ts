import { randomBytes } from "crypto";
import { onDocumentCreated, onDocumentWritten, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { setGlobalOptions, logger } from "firebase-functions/v2";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { getAuth } from "firebase-admin/auth";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { Expo, ExpoPushMessage } from "expo-server-sdk";
import { getStorage } from "firebase-admin/storage";
import * as functionsV1 from "firebase-functions/v1";

initializeApp();
setGlobalOptions({ region: "us-central1", maxInstances: 10 });
const db = getFirestore();
const expo = new Expo();

type Kind = "messages" | "matches" | "likes" | "events" | "updates";

async function nameOf(uid: string): Promise<string> {
  const s = await db.doc(`users/${uid}`).get();
  return (s.get("name") as string) || "Someone";
}

/** Send one push, respecting the member's notification switches; drops dead tokens. */
async function sendTo(uid: string, kind: Kind, msg: Omit<ExpoPushMessage, "to">): Promise<void> {
  const ref = db.doc(`users/${uid}/private/push`);
  const snap = await ref.get();
  const token = snap.get("token") as string | undefined;
  const prefs = (snap.get("prefs") ?? {}) as Record<string, boolean>;
  if (!token || !Expo.isExpoPushToken(token)) return;
  if (prefs.push === false || prefs[kind] === false) return;
  try {
    const [ticket] = await expo.sendPushNotificationsAsync([{ to: token, sound: "default", channelId: "default", ...msg }]);
    if (ticket?.status === "error") {
      logger.warn("push error", { uid, ticket });
      if (ticket.details?.error === "DeviceNotRegistered") await ref.update({ token: FieldValue.delete() });
    }
  } catch (e) {
    logger.error("push send failed", e);
  }
}

const listOf = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : []);

/** New chat message → push to the other person. */
export const onNewMessage = onDocumentCreated("matches/{matchId}/messages/{messageId}", async (event) => {
  const m = event.data?.data();
  if (!m) return;
  const match = (await db.doc(`matches/${event.params.matchId}`).get()).data();
  if (!match) return;
  if (listOf(match.blockedBy).length || listOf(match.unmatchedBy).length) return;
  const senderId = m.senderId as string;
  const recipient = listOf(match.userIds).find((u) => u !== senderId);
  if (!recipient) return;
  const text = typeof m.text === "string" && m.text.trim() ? m.text.trim() : "Sent you a photo";
  await sendTo(recipient, "messages", {
    title: await nameOf(senderId),
    body: text.length > 140 ? `${text.slice(0, 137)}...` : text,
    data: { type: "message", otherUid: senderId },
  });
});

/** Match created (or re-created after unmatch) → push to both people. */
export const onMatch = onDocumentWritten("matches/{matchId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!after) return;
  const a = after.createdAt as Timestamp | undefined;
  const b = before?.createdAt as Timestamp | undefined;
  if (!a || (b && b.isEqual(a))) return;
  if (listOf(after.unmatchedBy).length || listOf(after.blockedBy).length) return;
  const [u1, u2] = listOf(after.userIds);
  if (!u1 || !u2) return;
  const [n1, n2] = await Promise.all([nameOf(u1), nameOf(u2)]);
  await Promise.all([
    sendTo(u1, "matches", { title: "It's a match!", body: `You and ${n2} liked each other. Say hi!`, data: { type: "match", otherUid: u2 } }),
    sendTo(u2, "matches", { title: "It's a match!", body: `You and ${n1} liked each other. Say hi!`, data: { type: "match", otherUid: u1 } }),
  ]);
});

/** Someone liked you → push (skipped when it instantly became a match; that sends a match alert). */
export const onLike = onDocumentCreated("users/{uid}/likesReceived/{likerId}", async (event) => {
  const { uid, likerId } = event.params;
  const mine = await db.doc(`users/${uid}/swipes/${likerId}`).get();
  if (mine.get("liked") === true) return;
  const blocked = await db.doc(`users/${uid}/blocked/${likerId}`).get();
  if (blocked.exists) return;
  const comment = (event.data?.get("comment") as string | undefined)?.trim();
  await sendTo(uid, "likes", {
    title: "Someone likes you",
    body: comment ? "Someone liked you and left a comment. Open Hmong Date to see it." : "Open Hmong Date to see who liked you.",
    data: { type: "like" },
  });
});

const FRIENDS_PER_REWARD = 3;
const REWARD_MS = 7 * 24 * 60 * 60 * 1000;

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Unique random invite code like K7RX4MPA (no look-alike letters, nothing about the member). */
async function createInviteCode(uid: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const code = Array.from(randomBytes(8), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
    const ref = db.doc(`invites/${code}`);
    const ok = await db.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref, { uid, createdAt: FieldValue.serverTimestamp() });
      return true;
    });
    if (ok) return code;
  }
  throw new Error("Could not create a unique invite code");
}

/**
 * Users: give every member an invite code, and credit the inviter exactly once when a
 * referred friend finishes sign-up. Every 3 friends = 7 more days of free Unlimited.
 */
export const onUserWrite = onDocumentWritten("users/{uid}", async (event) => {
  const uid = event.params.uid;
  const after = event.data?.after.data();
  if (!after) return;
  const userRef = db.doc(`users/${uid}`);

  // Admin "Unlimited list": grant once the member's sign-in email is on it
  if (after.compChecked !== true) {
    try {
      const email = (await getAuth().getUser(uid)).email?.toLowerCase();
      const listed = email ? (await db.doc(`compEmails/${email}`).get()).exists : false;
      await userRef.update(listed ? { compChecked: true, complimentaryUnlimited: true, compSource: "admin-list" } : { compChecked: true });
    } catch (e) {
      logger.error("comp check failed", { uid, e });
    }
  }

  if (!after.inviteCode) {
    try {
      await userRef.update({ inviteCode: await createInviteCode(uid) });
    } catch (e) {
      logger.error("invite code failed", { uid, e });
    }
  }

  const code = typeof after.referredByCode === "string" ? after.referredByCode.trim().toUpperCase() : "";
  if (!code || after.onboardingComplete !== true || after.referralCredited) return;

  await db.runTransaction(async (tx) => {
    const me = await tx.get(userRef);
    if (me.get("referralCredited")) return;
    const invite = await tx.get(db.doc(`invites/${code}`));
    const inviterUid = invite.get("uid") as string | undefined;
    if (!inviterUid || inviterUid === uid) {
      tx.update(userRef, { referralCredited: "invalid" });
      return;
    }
    const inviterRef = db.doc(`users/${inviterUid}`);
    const inviter = await tx.get(inviterRef);
    if (!inviter.exists) {
      tx.update(userRef, { referralCredited: "invalid" });
      return;
    }
    const count = ((inviter.get("referralCount") as number) ?? 0) + 1;
    const update: Record<string, unknown> = { referralCount: count };
    if (count % FRIENDS_PER_REWARD === 0) {
      const current = (inviter.get("referralUnlimitedUntil") as Timestamp | undefined)?.toMillis() ?? 0;
      update.referralUnlimitedUntil = Timestamp.fromMillis(Math.max(current, Date.now()) + REWARD_MS);
    }
    tx.update(inviterRef, update);
    tx.set(db.doc(`users/${inviterUid}/referrals/${uid}`), { name: after.name ?? null, code, createdAt: FieldValue.serverTimestamp() });
    tx.update(userRef, { referralCredited: true, referredBy: inviterUid });
  });

  const credited = (await userRef.get()).get("referredBy") as string | undefined;
  if (credited) {
    const inv = await db.doc(`users/${credited}`).get();
    const count = (inv.get("referralCount") as number) ?? 0;
    const earned = count % FRIENDS_PER_REWARD === 0;
    await sendTo(credited, "matches", {
      title: earned ? "You earned a free week of Unlimited!" : "A friend joined Hmong Date",
      body: earned ? `${count} friends joined with your code. Enjoy Unlimited for 7 days.` : `${count % FRIENDS_PER_REWARD} of ${FRIENDS_PER_REWARD} friends joined with your code.`,
      data: { type: "referral" },
    });
  }
});

/** New event suggestion → alert every admin so it can be reviewed. */
export const onEventSuggested = onDocumentCreated("events/{eventId}", async (event) => {
  const e = event.data?.data();
  if (!e || e.status !== "pending") return;
  const admins = await db.collection("users").where("isAdmin", "==", true).get();
  await Promise.all(admins.docs.map((a) => sendTo(a.id, "events", {
    title: "New event to review",
    body: `${e.title ?? "An event"} — ${[e.city, e.state].filter(Boolean).join(", ")}`,
    data: { type: "event", eventId: event.params.eventId },
  })));
});

const centralDay = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "long", day: "numeric" }).format(new Date(ms));

/** Reply on an event comment → push to the person who wrote the comment being replied to. */
export const onEventComment = onDocumentCreated("events/{eventId}/comments/{commentId}", async (event) => {
  const c = event.data?.data();
  const target = typeof c?.replyTo === "string" ? c.replyTo : c?.parentId;
  if (!c || typeof target !== "string") return;
  const { eventId } = event.params;
  const parent = await db.doc(`events/${eventId}/comments/${target}`).get();
  const parentUid = parent.get("uid") as string | undefined;
  if (!parentUid || parentUid === c.uid) return;
  if ((await db.doc(`users/${parentUid}/blocked/${c.uid}`).get()).exists) return;
  const title = ((await db.doc(`events/${eventId}`).get()).get("title") as string) || "an event";
  const text = String(c.text ?? "").trim();
  await sendTo(parentUid, "events", {
    title: `${await nameOf(c.uid)} replied to you`,
    body: `On ${title}: ${text.length > 120 ? `${text.slice(0, 117)}...` : text}`,
    data: { type: "event", eventId },
  });
});

/** New events store 6 PM on the preceding venue date. Legacy dates use Chicago. */
export const eventReminders = onSchedule({ schedule: "0 * * * *", timeZone: "UTC" }, async () => {
  const now = Date.now();
  const snap = await db.collection("events").where("startsAt", ">", now)
    .where("startsAt", "<=", now + 32 * 3600000).get();
  const chicagoHour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", hour: "numeric", hourCycle: "h23",
  }).format(now));
  const due = snap.docs.filter(d => {
    if (d.get("status") !== "approved" || d.get("reminderSent") === true) return false;
    const reminder = d.get("reminderAt");
    return typeof reminder === "number" ? reminder <= now
      : chicagoHour === 18 && d.get("startsAt") <= now + 86400000;
  });
  for (const d of due) {
    const e = d.data();
    const place = [e.venue, e.city].filter(Boolean).join(", ");
    await Promise.all(listOf(e.going).map((uid) => sendTo(uid, "events", {
      title: `Event reminder: ${e.title ?? "your event"}`,
      body: `${e.dateText || centralDay(e.startsAt)}${e.timeText ? ` · ${e.timeText} ${e.timeZone ?? ""}` : ""}${place ? ` · ${place}` : ""}. See you there!`,
      data: { type: "event", eventId: d.id },
    })));
    await d.ref.update({ reminderSent: true });
    logger.info("event reminder sent", { eventId: d.id, people: listOf(e.going).length });
  }
});


/** Public, member-free copy of approved events for the signed-out website. */
export const onEventMirror = onDocumentWritten("events/{eventId}", async (event) => {
  const ref = db.doc(`publicEvents/${event.params.eventId}`);
  const e = event.data?.after.data();
  if (!e || e.status !== "approved") { await ref.delete().catch(() => {}); return; }
  await ref.set({
    title: e.title ?? "", description: e.description ?? "", venue: e.venue ?? "", city: e.city ?? "", state: e.state ?? "",
    ...(e.timeZone ? { timeZone: e.timeZone } : {}),
    dateText: e.dateText ?? "", timeText: e.timeText ?? "", startsAt: e.startsAt ?? 0, goingCount: listOf(e.going).length,
  });
});

async function requireAdmin(uid: string | undefined) {
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  if ((await db.doc(`users/${uid}`).get()).get("isAdmin") !== true) throw new HttpsError("permission-denied", "Admins only.");
}

/** Admin: every account with sign-up date, last sign-in, last active and status. */
export const adminListUsers = onCall({ memory: "512MiB", timeoutSeconds: 120 }, async (req) => {
  await requireAdmin(req.auth?.uid);
  const docs = new Map((await db.collection("users").get()).docs.map((d) => [d.id, d.data()]));
  const out: Record<string, unknown>[] = [];
  let token: string | undefined;
  do {
    const page = await getAuth().listUsers(1000, token);
    for (const u of page.users) {
      const d = docs.get(u.uid) ?? {};
      out.push({
        uid: u.uid, email: u.email ?? null, name: d.name ?? u.displayName ?? null, photo: Array.isArray(d.photos) ? d.photos[0] ?? null : null,
        provider: u.providerData[0]?.providerId ?? "password", createdAt: Date.parse(u.metadata.creationTime),
        lastSignIn: u.metadata.lastSignInTime ? Date.parse(u.metadata.lastSignInTime) : null,
        lastActive: d.lastActiveAt?.toMillis?.() ?? null, disabled: u.disabled, onboarded: d.onboardingComplete === true,
        unlimited: d.complimentaryUnlimited === true || d.complimentary === true || d.tier === "unlimited", isAdmin: d.isAdmin === true,
        state: d.hometownState ?? null, referralCount: d.referralCount ?? 0,
      });
    }
    token = page.pageToken;
  } while (token);
  return { users: out };
});

/** Admin: block (can't sign in, hidden) or unblock an account. */
export const adminSetBlocked = onCall(async (req) => {
  await requireAdmin(req.auth?.uid);
  const uid = String(req.data?.uid ?? "");
  const blocked = req.data?.blocked === true;
  if (!uid || uid === req.auth?.uid) throw new HttpsError("invalid-argument", "Pick another member.");
  await getAuth().updateUser(uid, { disabled: blocked });
  if (blocked) await getAuth().revokeRefreshTokens(uid);
  await db.doc(`users/${uid}`).set({ blockedByAdmin: blocked }, { merge: true });
  return { ok: true };
});

/** Admin "Unlimited list": adding an email grants an existing member right away; removing takes it back. */
export const onCompEmailWrite = onDocumentWritten("compEmails/{email}", async (event) => {
  const email = event.params.email;
  let uid: string;
  try { uid = (await getAuth().getUserByEmail(email)).uid; } catch { return; }
  const ref = db.doc(`users/${uid}`);
  if (event.data?.after.exists) await ref.set({ complimentaryUnlimited: true, compSource: "admin-list", compChecked: true }, { merge: true });
  else if ((await ref.get()).get("compSource") === "admin-list") await ref.set({ complimentaryUnlimited: false, compSource: null }, { merge: true });
});


async function retryCleanup(action: () => Promise<unknown>): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await action();
      return;
    } catch (error) {
      if (attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
}

/** Preserve conversations for remaining members and remove profile data and RSVPs. */
async function purgeUser(uid: string): Promise<void> {
  const userRef = db.doc(`users/${uid}`);
  // Likes/swipes this member left on others, and others' swipes on this member
  const [mySwipes, likedMe] = await Promise.all([userRef.collection("swipes").get(), userRef.collection("likesReceived").get()]);
  const cleanup: (() => Promise<unknown>)[] = [];
  mySwipes.forEach((d) => cleanup.push(() => db.doc(`users/${d.id}/likesReceived/${uid}`).delete()));
  likedMe.forEach((d) => cleanup.push(() => db.doc(`users/${d.id}/swipes/${uid}`).delete()));
  // Keep the source records until every dependent deletion has succeeded.
  for (let offset = 0; offset < cleanup.length; offset += 30) {
    await Promise.all(cleanup.slice(offset, offset + 30).map(retryCleanup));
  }

  // Chats: keep for the other member; remove when nobody is left
  const matches = await db.collection("matches").where("userIds", "array-contains", uid).get();
  for (const m of matches.docs) {
    const deleted = new Set<string>([...((m.get("deletedUsers") as string[] | undefined) ?? []), uid]);
    const ids = (m.get("userIds") as string[]) ?? [];
    if (ids.every((x) => deleted.has(x))) await db.recursiveDelete(m.ref);
    else await m.ref.set({ deletedUsers: FieldValue.arrayUnion(uid) }, { merge: true });
  }

  const responses = await Promise.all(["going", "notGoing", "goingHidden"].map(field =>
    db.collection("events").where(field, "array-contains", uid).get()));
  const events = new Map(responses.flatMap(result => result.docs.map(e => [e.id, e.ref] as const)));
  await Promise.all([...events.values()].map(ref => retryCleanup(() => ref.update({
    going: FieldValue.arrayRemove(uid), goingHidden: FieldValue.arrayRemove(uid),
    notGoing: FieldValue.arrayRemove(uid),
  }))));

  await retryCleanup(() => getStorage().bucket().deleteFiles({ prefix: `users/${uid}/` }));
  await retryCleanup(() => db.recursiveDelete(userRef));
  logger.info("[purge] removed", uid);
}

async function deleteAuthUser(uid: string): Promise<void> {
  try { await getAuth().deleteUser(uid); } catch (e) {
    if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
  }
}

/** Deleting someone in Firebase Console → Authentication also wipes their profile. */
export const onAuthUserDeleted = functionsV1.runWith({ failurePolicy: true }).auth.user().onDelete(async (user) => {
  await purgeUser(user.uid);
});

/** Admin: permanently delete a member and everything they posted. */
export const adminDeleteUser = onCall({ timeoutSeconds: 120 }, async (req) => {
  await requireAdmin(req.auth?.uid);
  const uid = String(req.data?.uid ?? "");
  if (!uid || uid === req.auth?.uid) throw new HttpsError("invalid-argument", "Pick another member.");
  if ((await db.doc(`users/${uid}`).get()).get("isAdmin") === true) throw new HttpsError("failed-precondition", "Remove admin access first.");
  await purgeUser(uid);
  await deleteAuthUser(uid);
  return { ok: true };
});

/** Member: delete my own account and everything in it. */
export const deleteMyAccount = onCall({ timeoutSeconds: 120 }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  await purgeUser(uid);
  await deleteAuthUser(uid);
  return { ok: true };
});

/** Sign in with Apple on Android: Apple posts the result here, we hand it back to the app. */
export const appleAuthCallback = onRequest(async (req, res) => {
  const src = (req.method === "POST" ? req.body : req.query) ?? {};
  const pick = (k: string) => (typeof src[k] === "string" ? (src[k] as string) : "");
  const params = new URLSearchParams();
  for (const k of ["id_token", "code", "state", "user", "error"]) if (pick(k)) params.set(k, pick(k));
  const target = `rork-app://apple-auth?${params.toString()}`;
  const href = target.replace(/"/g, "&quot;");
  res.set("Cache-Control", "no-store");
  res.set("Location", target);
  res.status(303).send(`<!doctype html><meta name="viewport" content="width=device-width"><meta name="theme-color" content="#0c0719"><body style="margin:0;background:#0c0719;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center"><div><p style="font-size:16px">Signing you in…</p><a href="${href}" style="color:#e0b85c;font-size:14px">Tap here if the app doesn't open</a></div></body>`);
});

/** Card suggestion approved/rejected → note in the app + push to the member who suggested it. */
export const onCardReviewed = onDocumentUpdated("interestCards/{cardId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || before.status === after.status) return;
  if (after.status !== "approved" && after.status !== "rejected") return;
  if (before.status !== "pending") return; // moving between Next update and Archive is silent
  const uid = after.createdBy as string | undefined;
  if (!uid) return;
  const label = String(after.label ?? "your card");
  const approved = after.status === "approved";
  const title = approved ? "Your idea was approved!" : "About your card idea";
  const body = approved
    ? `Thanks for suggesting "${label}". It was approved and will be added in a future update.`
    : `Thanks for suggesting "${label}". The admin has rejected this request.`;
  await db.collection(`users/${uid}/notices`).add({ title, body, read: false, createdAt: FieldValue.serverTimestamp(), cardId: event.params.cardId });
  await sendTo(uid, "updates", { title, body, data: { type: "notice" } });
});

/** A phone belongs to whoever signed in on it last: drop its token from any other account. */
export const onPushTokenWrite = onDocumentWritten("users/{uid}/private/push", async (event) => {
  const token = event.data?.after.get("token") as string | undefined;
  if (!token || token === event.data?.before.get("token")) return;
  const { uid } = event.params;
  const ref = db.doc(`pushTokens/${token.replace(/\//g, "_")}`);
  const prev = (await ref.get()).get("uid") as string | undefined;
  if (prev && prev !== uid) {
    const other = db.doc(`users/${prev}/private/push`);
    if ((await other.get()).get("token") === token) await other.update({ token: FieldValue.delete() });
  }
  await ref.set({ uid, updatedAt: FieldValue.serverTimestamp() });
});
