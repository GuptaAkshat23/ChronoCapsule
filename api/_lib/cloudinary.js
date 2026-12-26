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

/** Returns the settings with the proof that they come from this app. Cloudinary refuses any change to them. */
function sign(settings) {
  const { CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!key || !secret) throw new Error("CLOUDINARY_API_KEY or CLOUDINARY_API_SECRET is not set");

  const signed = { ...settings, timestamp: Math.floor(Date.now() / 1000) };
  // Cloudinary checks a hash of the settings in alphabetical order plus the secret.
  const text = Object.keys(signed).sort().map((name) => `${name}=${signed[name]}`).join("&");
  const signature = crypto.createHash("sha1").update(text + secret).digest("hex");
  return { ...signed, api_key: key, signature };
}

/**
 * Permission to upload one file, for an hour. The name is fixed and can't be
 * overwritten, so it can't be used for a second file.
 */
function signUpload(uid) {
  return sign({ public_id: `chronocapsule/${uid}/${crypto.randomUUID()}`, overwrite: "false" });
}

/** Deletes one file, given its id such as "image/folder/name". A missing file is fine. */
async function deleteFile(mediaId) {
  const slash = mediaId.indexOf("/");
  const type = mediaId.slice(0, slash);
  const publicId = mediaId.slice(slash + 1);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${type}/destroy`, {
    method: "POST",
    body: new URLSearchParams(sign({ public_id: publicId, invalidate: "true" })),
  });
  const { result, error } = await response.json();
  if (result !== "ok" && result !== "not found") {
    throw new Error(`Cloudinary couldn't delete ${mediaId}: ${error?.message || result}`);
  }
}

module.exports = { deleteFile, mediaIdFromUrl, signUpload };
