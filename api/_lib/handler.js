const { getAuth } = require("firebase-admin/auth");
const { connect } = require("./firebase");

/** An error whose message is safe to send to the browser. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Wraps an action so that it only runs for a signed-in user. Sends back what it returns. */
function forSignedInUser(action) {
  return async (req, res) => {
    try {
      if (req.method !== "POST") throw new HttpError(405, "Use POST");
      connect();

      const token = (req.headers.authorization || "").replace(/^Bearer /, "");
      let user;
      try {
        user = await getAuth().verifyIdToken(token);
      } catch {
        throw new HttpError(401, "Please sign in again");
      }

      const result = await action(user, req.body || {});
      res.status(200).json({ ok: true, ...result });
    } catch (err) {
      if (!(err instanceof HttpError)) console.error(err);
      res.status(err.status || 500).json({ error: err instanceof HttpError ? err.message : "Something went wrong" });
    }
  };
}

module.exports = { forSignedInUser, HttpError };
