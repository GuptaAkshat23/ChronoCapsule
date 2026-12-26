const CLOUD_NAME = "dbijv7rqo";
const UPLOAD_PRESET = "chrono_capsule_uploads";
// "auto" lets Cloudinary detect the type. The "image" endpoint rejects videos.
const UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`;

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp", "svg", "avif", "bmp", "heic", "heif", "tif", "tiff"];
const VIDEO_EXTENSIONS = ["mp4", "webm", "ogg", "ogv", "mov", "m4v", "avi", "mkv", "3gp"];

const getExtension = (url) => url.split(/[?#]/)[0].split(".").pop().toLowerCase();

export function getMediaType(url) {
  const extension = getExtension(url);
  if (extension === "pdf") return "pdf";
  if (url.includes("/video/upload/") || VIDEO_EXTENSIONS.includes(extension)) return "video";
  if (url.includes("/image/upload/") || IMAGE_EXTENSIONS.includes(extension)) return "image";
  return "unknown";
}

/**
 * Phones save .mov and .heic files, which many browsers can't show. Cloudinary
 * converts a file when it is requested with another extension.
 */
export function getDisplayUrl(url) {
  const extension = getExtension(url);
  if (url.includes("/video/upload/") && !["mp4", "webm"].includes(extension)) {
    return url.replace(/\.[^./]+$/, ".mp4");
  }
  if (url.includes("/image/upload/") && ["heic", "heif", "tif", "tiff"].includes(extension)) {
    return url.replace(/\.[^./]+$/, ".jpg");
  }
  return url;
}

async function uploadFile(file) {
  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", UPLOAD_PRESET);
  const response = await fetch(UPLOAD_URL, { method: "POST", body });
  const data = await response.json();
  if (!response.ok || !data.secure_url) {
    throw new Error(data.error?.message || "Upload failed");
  }
  return { url: data.secure_url, id: `${data.resource_type}/${data.public_id}` };
}

export class UploadError extends Error {}

/** Uploads every file and returns their addresses and Cloudinary ids, or throws an UploadError that names the ones that failed. */
export async function uploadFiles(files) {
  const results = await Promise.allSettled(files.map(uploadFile));
  const failed = files.filter((_, i) => results[i].status === "rejected");
  if (failed.length) {
    results.forEach((r) => r.status === "rejected" && console.error("Upload error:", r.reason));
    throw new UploadError(
      `Couldn't upload ${failed.map((f) => f.name).join(", ")}. ` +
        "The capsule was not sealed. Try again, or remove the file."
    );
  }
  return results.map((r) => r.value);
}
