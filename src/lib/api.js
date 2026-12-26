import { auth } from "../firebase";

async function callApi(path, body = {}) {
  const token = await auth.currentUser.getIdToken();
  const response = await fetch(`/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path} failed with status ${response.status}`);
  return response.json();
}

/** Deletes a capsule with its photos and videos. */
export const deleteCapsule = (capsuleId) => callApi("delete-capsule", { capsuleId });

/** Deletes the signed-in user, their capsules and their files. Needs a recent sign-in. */
export const deleteAccount = () => callApi("delete-account");

/** Finds which of these emails have an account: [{ uid, email, username }]. */
export const findPeople = async (emails) => (emails.length ? (await callApi("find-people", { emails })).people : []);

/** Gets one set of signed upload settings per file. Cloudinary refuses files without them. */
export const signUploads = async (count) => (await callApi("sign-uploads", { count })).uploads;
