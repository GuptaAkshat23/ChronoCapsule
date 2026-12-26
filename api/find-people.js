const { getFirestore } = require("firebase-admin/firestore");
const { forSignedInUser, HttpError } = require("./_lib/handler");

const MAX_EMAILS = 100; // the same as in src/components/CreateCapsule.jsx
const IN_QUERY_LIMIT = 30; // emails per Firestore "in" query

/** Finds which of the given emails have an account. The full list of users stays private. */
module.exports = forSignedInUser(async (user, { emails }) => {
  if (!Array.isArray(emails) || emails.length > MAX_EMAILS || !emails.every((e) => typeof e === "string")) {
    throw new HttpError(400, "Unknown emails");
  }

  const people = [];
  for (let i = 0; i < emails.length; i += IN_QUERY_LIMIT) {
    const { docs } = await getFirestore().collection("users")
      .where("email", "in", emails.slice(i, i + IN_QUERY_LIMIT)).get();
    docs.forEach((d) => people.push({ uid: d.id, email: d.data().email, username: d.data().username }));
  }
  return { people };
});
