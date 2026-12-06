// One-time cleanup: delete every member except the kept accounts. Usage: node cleanup-users.js [--go]
const admin = require("firebase-admin");
admin.initializeApp({
  credential: admin.credential.cert(require("../../expo/scripts/service-account.json")),
  storageBucket: "hmong-date.firebasestorage.app",
});
const db = admin.firestore();
const KEEP = new Set(["qzzlzxmikPenwPyzln655CihSwh2", "AtuW4BnJFXNoh7pmvwKhRL3DMbu1", "FwMVl7o8IXQOmm2qBv4m8h34DWh2"]);
const GO = process.argv.includes("--go");

async function purge(uid, removed) {
  const ref = db.doc(`users/${uid}`);
  const [sw, lk] = await Promise.all([ref.collection("swipes").get(), ref.collection("likesReceived").get()]);
  await Promise.allSettled([
    ...sw.docs.map((d) => db.doc(`users/${d.id}/likesReceived/${uid}`).delete()),
    ...lk.docs.map((d) => db.doc(`users/${d.id}/swipes/${uid}`).delete()),
  ]);
  for (const m of (await db.collection("matches").where("userIds", "array-contains", uid).get()).docs) {
    const ids = m.get("userIds") || [];
    if (ids.every((x) => removed.has(x))) await db.recursiveDelete(m.ref);
    else await m.ref.set({ deletedUsers: admin.firestore.FieldValue.arrayUnion(uid) }, { merge: true });
  }
  for (const e of (await db.collection("events").where("going", "array-contains", uid).get()).docs)
    await e.ref.update({ going: admin.firestore.FieldValue.arrayRemove(uid) });
  await admin.storage().bucket().deleteFiles({ prefix: `users/${uid}/` }).catch(() => {});
  await db.recursiveDelete(ref);
  await admin.auth().deleteUser(uid).catch((e) => { if (e.code !== "auth/user-not-found") throw e; });
}

(async () => {
  const authIds = (await admin.auth().listUsers(1000)).users.map((u) => u.uid);
  const docIds = (await db.collection("users").get()).docs.map((d) => d.id);
  const [files] = await admin.storage().bucket().getFiles({ prefix: "users/" });
  const folderIds = files.map((f) => f.name.split("/")[1]).filter(Boolean);
  const kept = [...KEEP].filter((k) => authIds.includes(k));
  if (kept.length !== KEEP.size) throw new Error("A kept account is missing; stopping.");
  const removed = new Set([...authIds, ...docIds, ...folderIds].filter((x) => !KEEP.has(x)));
  console.log(`Keeping ${KEEP.size}, removing ${removed.size} members.`);
  if (!GO) return console.log("Dry run only. Add --go to delete.");
  let n = 0;
  for (const uid of removed) { await purge(uid, removed); n++; }
  console.log(`Deleted ${n} members.`);
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
