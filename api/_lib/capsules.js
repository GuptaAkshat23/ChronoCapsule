const { getFirestore } = require("firebase-admin/firestore");
const { deleteFile, mediaIdFromUrl } = require("./cloudinary");

const isMediaId = (id) =>
  typeof id === "string" && /^(image|video|raw)\/[^\s/]/.test(id) && !id.includes("//") && id === id.trim();

/** The files of a capsule. Capsules sealed before the update only have addresses. */
function getMediaIds({ mediaIds, mediaUrls = [] }) {
  return [...new Set((mediaIds || mediaUrls.map(mediaIdFromUrl)).filter(isMediaId))];
}

/** Deletes a capsule with its files. Files go first, so that a failure can be retried. */
async function deleteCapsule(capsule) {
  const db = getFirestore();
  const contents = db.collection("capsuleContents");
  const contentRef = contents.doc(capsule.id);
  const content = (await contentRef.get()).data() || capsule.data();

  await Promise.all(getMediaIds(content).map(async (mediaId) => {
    // Someone could list another person's file in their own capsule and then
    // delete that capsule. A file that another capsule uses is kept.
    const users = await contents.where("mediaIds", "array-contains", mediaId).limit(2).get();
    if (users.docs.every((d) => d.id === capsule.id)) await deleteFile(mediaId);
  }));

  await db.batch().delete(contentRef).delete(capsule.ref).commit();
}

module.exports = { deleteCapsule, getMediaIds };
