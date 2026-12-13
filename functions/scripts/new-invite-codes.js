// One-time: give every member a new random invite code. Old codes keep working.
// node scripts/new-invite-codes.js [--go]
const { randomBytes } = require("crypto");
const admin = require("firebase-admin");
const key = process.env.GOOGLE_APPLICATION_CREDENTIALS ? undefined : require("../../expo/scripts/service-account.json");
admin.initializeApp(key ? { credential: admin.credential.cert(key) } : undefined);
const db = admin.firestore();
const CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const go = process.argv.includes("--go");

async function newCode(uid) {
  for (let i = 0; i < 20; i++) {
    const code = Array.from(randomBytes(8), (b) => CHARS[b % CHARS.length]).join("");
    const ref = db.doc(`invites/${code}`);
    const ok = await db.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref, { uid, createdAt: admin.firestore.FieldValue.serverTimestamp() });
      return true;
    });
    if (ok) return code;
  }
  throw new Error("no unique code");
}

(async () => {
  const users = await db.collection("users").get();
  console.log(`${users.size} members${go ? "" : " (dry run, add --go)"}`);
  for (const u of users.docs) {
    const old = u.get("inviteCode");
    if (!go) { console.log(u.id.slice(0, 6), old); continue; }
    const code = await newCode(u.id);
    await u.ref.update({ inviteCode: code });
    console.log(u.id.slice(0, 6), old, "->", code);
  }
  process.exit(0);
})();
