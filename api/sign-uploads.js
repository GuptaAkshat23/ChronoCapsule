const { signUpload } = require("./_lib/cloudinary");
const { forSignedInUser, HttpError } = require("./_lib/handler");

const MAX_FILES = 50; // the same as in src/lib/media.js

/** Lets a signed-in user upload a number of files straight to Cloudinary. */
module.exports = forSignedInUser(async (user, { count }) => {
  if (!Number.isInteger(count) || count < 1 || count > MAX_FILES) throw new HttpError(400, "Unknown number of files");
  return { uploads: Array.from({ length: count }, () => signUpload(user.uid)) };
});
