const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { deleteCapsule } = require("./_lib/capsules");
const { forSignedInUser, HttpError } = require("./_lib/handler");

const RECENT_SIGN_IN = 5 * 60; // seconds
const AT_ONCE = 5;

module.exports = forSignedInUser(async (user) => {
  if (Date.now() / 1000 - user.auth_time > RECENT_SIGN_IN) throw new HttpError(401, "Please sign in again");

  const db = getFirestore();
  const { docs } = await db.collection("capsules").where("creatorId", "==", user.uid).get();
  for (let i = 0; i < docs.length; i += AT_ONCE) {
    await Promise.all(docs.slice(i, i + AT_ONCE).map(deleteCapsule));
  }

  const names = await db.collection("usernames").where("uid", "==", user.uid).get();
  const batch = db.batch();
  names.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(db.collection("users").doc(user.uid));
  await batch.commit();

  await getAuth().deleteUser(user.uid);
});
