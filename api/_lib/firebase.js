const { cert, getApps, initializeApp } = require("firebase-admin/app");

/** Connects with the service account key saved in Vercel's environment variables. */
function connect() {
  if (getApps().length) return;
  const key = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!key) throw new Error("FIREBASE_SERVICE_ACCOUNT is not set");
  initializeApp({ credential: cert(JSON.parse(key)) });
}

module.exports = { connect };
