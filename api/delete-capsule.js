const { getFirestore } = require("firebase-admin/firestore");
const { deleteCapsule } = require("./_lib/capsules");
const { forSignedInUser, HttpError } = require("./_lib/handler");

module.exports = forSignedInUser(async (user, { capsuleId }) => {
  if (typeof capsuleId !== "string" || !/^[\w-]+$/.test(capsuleId)) throw new HttpError(400, "Unknown capsule");
  const capsule = await getFirestore().collection("capsules").doc(capsuleId).get();
  if (!capsule.exists) return; // already deleted
  if (capsule.data().creatorId !== user.uid) throw new HttpError(403, "Only the creator can delete a capsule");
  await deleteCapsule(capsule);
});
