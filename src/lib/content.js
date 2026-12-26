import { collection, doc, getDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";

/** Saves a capsule. Its message and files go in a document that stays locked until openDate. */
export async function sealCapsule(details, { message, media }) {
  const ref = doc(collection(db, "capsules"));
  const batch = writeBatch(db);
  batch.set(ref, { ...details, mediaCount: media.length });
  batch.set(doc(db, "capsuleContents", ref.id), {
    message,
    mediaUrls: media.map((m) => m.url),
    mediaIds: media.map((m) => m.id),
  });
  await batch.commit();
}

/** Loads the message and files of an open capsule. Fails while it is sealed. */
export async function loadContent(capsule) {
  // Capsules that scripts/migrate.js hasn't updated yet still hold their contents.
  if (capsule.message !== undefined) return { message: capsule.message, mediaUrls: capsule.mediaUrls || [] };
  const snap = await getDoc(doc(db, "capsuleContents", capsule.id));
  if (!snap.exists()) throw new Error(`Capsule ${capsule.id} has no contents`);
  return snap.data();
}

export const getMediaCount = (capsule) => capsule.mediaCount ?? capsule.mediaUrls?.length ?? 0;
