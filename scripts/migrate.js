/*
 * One-time update of the data that existed before firestore.rules was changed:
 *   - moves each capsule's message and files into capsuleContents
 *   - reserves every existing username
 *
 * Preview:  node scripts/migrate.js path/to/service-account-key.json
 * Run:      node scripts/migrate.js path/to/service-account-key.json --apply
 *
 * It is safe to run more than once.
 */
const fs = require("fs");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { getMediaIds } = require("../api/_lib/capsules");
const { connect } = require("../api/_lib/firebase");

async function moveContents(db, apply) {
  const { docs } = await db.collection("capsules").get();
  const old = docs.filter((d) => "message" in d.data() || "mediaUrls" in d.data());
  console.log(`Capsules: ${docs.length} in total, ${old.length} to update`);

  for (const capsule of old) {
    const { message = "", mediaUrls = [] } = capsule.data();
    const mediaIds = getMediaIds({ mediaUrls });
    if (mediaIds.length < new Set(mediaUrls).size) {
      console.log(`  Capsule ${capsule.id} has a file that isn't in your Cloudinary account. It stays visible.`);
    }
    if (!apply) continue;
    await db.batch()
      .set(db.collection("capsuleContents").doc(capsule.id), { message, mediaUrls, mediaIds })
      .update(capsule.ref, {
        message: FieldValue.delete(),
        mediaUrls: FieldValue.delete(),
        mediaCount: mediaUrls.length,
      })
      .commit();
  }
}

async function reserveUsernames(db, apply) {
  const taken = new Map();
  (await db.collection("usernames").get()).forEach((d) => taken.set(d.id, d.data().uid));

  const { docs } = await db.collection("users").get();
  const joined = (d) => d.data().createdAt?.toMillis?.() ?? Infinity;
  docs.sort((a, b) => (joined(a) < joined(b) ? -1 : 1)); // the first to join gets the name

  let reserved = 0;
  for (const user of docs) {
    const { username } = user.data();
    const name = typeof username === "string" ? username.toLowerCase() : "";
    if (!name || name.includes("/")) {
      console.log(`  User ${user.id} has no usable username. Skipped.`);
    } else if (!taken.has(name)) {
      if (apply) await db.collection("usernames").doc(name).create({ uid: user.id });
      taken.set(name, user.id);
      reserved++;
    } else if (taken.get(name) !== user.id) {
      console.log(`  "${username}" is used by more than one account. Both keep it, but nobody new can take it.`);
    }
  }
  console.log(`Users: ${docs.length} in total, ${reserved} usernames to reserve`);
}

async function main() {
  const [keyPath, flag] = process.argv.slice(2);
  if (!keyPath) throw new Error("Add the path to your service account key file");
  process.env.FIREBASE_SERVICE_ACCOUNT = fs.readFileSync(keyPath, "utf8");
  connect();

  const apply = flag === "--apply";
  const db = getFirestore();
  await moveContents(db, apply);
  await reserveUsernames(db, apply);
  console.log(apply ? "Done." : "This was a preview. Nothing was changed. Add --apply to run it.");
}

main().catch((err) => {
  console.error("Stopped:", err.message);
  process.exitCode = 1;
});
