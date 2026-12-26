import { doc, runTransaction } from "firebase/firestore";
import { db } from "../firebase";

export const sanitizeUsername = (value) => value.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 24);

export const USERNAME_TAKEN = "That username is taken. Please choose another.";

/**
 * Saves the signed-in user's profile. Returns false if someone else has the username.
 * The transaction and the one document per name stop two people from getting the same one.
 */
export function claimUsername(user, username) {
  const nameRef = doc(db, "usernames", username.toLowerCase());
  return runTransaction(db, async (transaction) => {
    if ((await transaction.get(nameRef)).exists()) return false;
    transaction.set(nameRef, { uid: user.uid });
    transaction.set(doc(db, "users", user.uid), {
      uid: user.uid,
      username,
      email: user.email,
      createdAt: new Date(),
    });
    return true;
  });
}

/**
 * Tells whether the user's email is confirmed. A sign-in token keeps the old answer
 * for up to an hour, and the database rules read the token, so it is renewed if needed.
 */
export async function refreshEmailVerified(user) {
  if (!user.emailVerified) return false;
  const { claims } = await user.getIdTokenResult();
  if (!claims.email_verified) await user.getIdToken(true);
  return true;
}

const AUTH_ERRORS = {
  // Firebase now sends one code for both a wrong password and an unknown email.
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/user-not-found": "Incorrect email or password.",
  "auth/wrong-password": "Incorrect email or password.",
  "auth/missing-password": "Please enter your password.",
  "auth/email-already-in-use": "An account with this email already exists.",
  "auth/weak-password": "Password must be at least 6 characters.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/too-many-requests": "Too many attempts. Please wait and try again.",
  "auth/network-request-failed": "Can't reach the server. Check your connection and try again.",
  "auth/popup-closed-by-user": "The Google window was closed. Try again.",
  "auth/cancelled-popup-request": "The Google window was closed. Try again.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/operation-not-allowed": "This sign-in method is turned off in the Firebase console.",
  "auth/unauthorized-domain": "This website address isn't on the authorized domains list in the Firebase console.",
  "auth/user-mismatch": "That is a different Google account. Choose the one you signed in with.",
};

export const authErrorMessage = (code) =>
  AUTH_ERRORS[code] || `Something went wrong. Please try again.${code ? ` (${code})` : ""}`;
