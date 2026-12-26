const crypto = require("crypto");

const CLOUD_NAME = "dbijv7rqo"; // the same as in src/lib/media.js

/**
 * Reads "image/folder/name" out of a Cloudinary address, for capsules sealed
 * before the id was saved with them. Returns null for any other address.
 */
function mediaIdFromUrl(url) {
  const match = /^https:\/\/res\.cloudinary\.com\/([^/]+)\/(image|video|raw)\/upload\/(?:v\d+\/)?([^?#]+)$/.exec(url);
  if (!match || match[1] !== CLOUD_NAME) return null;
  const [, , type, path] = match;
  const name = decodeURIComponent(path);
  return `${type}/${type === "raw" ? name : name.replace(/\.[^./]+$/, "")}`;
}

/** Deletes one file, given its id such as "image/folder/name". A missing file is fine. */
async function deleteFile(mediaId) {
  const { CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!key || !secret) throw new Error("CLOUDINARY_API_KEY or CLOUDINARY_API_SECRET is not set");

  const slash = mediaId.indexOf("/");
  const type = mediaId.slice(0, slash);
  const publicId = mediaId.slice(slash + 1);
  const timestamp = Math.floor(Date.now() / 1000);
  // Cloudinary checks a hash of the settings in alphabetical order plus the secret.
  const signature = crypto
    .createHash("sha1")
    .update(`invalidate=true&public_id=${publicId}&timestamp=${timestamp}${secret}`)
    .digest("hex");

  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${type}/destroy`, {
    method: "POST",
    body: new URLSearchParams({ public_id: publicId, timestamp, invalidate: "true", api_key: key, signature }),
  });
  const { result, error } = await response.json();
  if (result !== "ok" && result !== "not found") {
    throw new Error(`Cloudinary couldn't delete ${mediaId}: ${error?.message || result}`);
  }
}

module.exports = { deleteFile, mediaIdFromUrl };
