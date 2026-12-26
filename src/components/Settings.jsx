import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { auth } from "../firebase";
import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  GoogleAuthProvider,
  reauthenticateWithPopup,
} from "firebase/auth";
import { authErrorMessage, deleteUserData } from "../lib/account";
import { GoogleLogo } from "./Art";
import PasswordInput from "./PasswordInput";

export default function Settings() {
  const navigate = useNavigate();
  const user = auth.currentUser;

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [deleteStep, setDeleteStep] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState(null);

  /* An account can have both a password and Google */
  const providers = user?.providerData?.map((p) => p.providerId) || [];
  const isGoogleUser = providers.includes("google.com");
  const hasPassword = providers.includes("password") || !isGoogleUser;
  const signInMethod = [isGoogleUser && "Google", hasPassword && "Email and password"].filter(Boolean).join(", ");

  const passwordErrorMessage = (code) =>
    ["auth/invalid-credential", "auth/wrong-password"].includes(code)
      ? "The current password is incorrect."
      : authErrorMessage(code);

  /* ── Change password ── */
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError(null); setSuccess(null);
    if (!user) { setError("No user signed in."); return; }
    if (newPassword !== confirmPassword) { setError("New passwords don't match."); return; }
    if (newPassword.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (newPassword === oldPassword) { setError("New password must differ from the old one."); return; }

    setIsLoading(true);
    try {
      const cred = EmailAuthProvider.credential(user.email, oldPassword);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPassword);
      setSuccess("Password updated successfully.");
      setOldPassword(""); setNewPassword(""); setConfirmPassword("");
    } catch (err) {
      setError(passwordErrorMessage(err.code));
    } finally {
      setIsLoading(false);
    }
  };

  /* ── Delete account ── */
  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE") {
      setDeleteError("Type DELETE exactly to confirm.");
      return;
    }
    setIsLoading(true);
    setDeleteError(null);

    /* Sign in again first: Firebase refuses to delete an account after an old
       sign-in, and by then the data would already be gone. */
    try {
      if (hasPassword) {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, deletePassword));
      } else {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
      }
    } catch (err) {
      setDeleteError(`${passwordErrorMessage(err.code)} Nothing was deleted.`);
      setIsLoading(false);
      return;
    }

    try {
      await deleteUserData(user.uid);
      await deleteUser(user);
      navigate("/auth");
    } catch (err) {
      console.error("Account deletion error:", err);
      setDeleteError("Couldn't finish deleting your account. Please try again.");
      setIsLoading(false);
    }
  };

  const closeDelete = () => {
    setDeleteStep(false);
    setDeleteConfirmText("");
    setDeletePassword("");
    setDeleteError(null);
  };

  return (
    <>
      <div className="title-band green"><h1>Settings</h1></div>
      <main className="page settings">
        <section>
          <h2>Account</h2>
          <dl>
            <div><dt>Email</dt><dd>{user?.email}</dd></div>
            <div><dt>You sign in with</dt><dd>{signInMethod}</dd></div>
          </dl>
        </section>

        <section>
          <h2>Password</h2>
          {!hasPassword ? (
            <p className="google-note"><GoogleLogo /> You sign in with Google, so there is no password to change here.</p>
          ) : (
            <form onSubmit={handleChangePassword} className="stack">
              {error && <p className="notice error" role="alert">{error}</p>}
              {success && <p className="notice success" role="status">{success}</p>}
              <div className="field">
                <label htmlFor="old-password">Current password</label>
                <PasswordInput id="old-password" value={oldPassword} required onChange={(e) => setOldPassword(e.target.value)} autoComplete="current-password" />
              </div>
              <div className="field">
                <label htmlFor="new-password">New password</label>
                <PasswordInput id="new-password" value={newPassword} required onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" />
              </div>
              <div className="field">
                <label htmlFor="confirm-password">New password again</label>
                <PasswordInput id="confirm-password" value={confirmPassword} required onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
              </div>
              <button type="submit" disabled={isLoading} className="btn btn-dark">
                {isLoading && !deleteStep && <span className="spinner small" />} Update Password
              </button>
            </form>
          )}
        </section>

        <section>
          <h2>Delete account</h2>
          <div className="stack">
            <p>
              This deletes your account and every capsule you made, also for the people you shared them with. It can't be undone.
              {!hasPassword && " Google will ask you to sign in again first."}
            </p>
            {!deleteStep ? (
              <button className="btn btn-danger-light" onClick={() => { setDeleteStep(true); setDeleteError(null); }}>
                Delete My Account
              </button>
            ) : (
              <>
                {deleteError && <p className="notice error" role="alert">{deleteError}</p>}
                {hasPassword && (
                  <div className="field">
                    <label htmlFor="delete-password">Your password</label>
                    <PasswordInput id="delete-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} autoComplete="current-password" />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="delete-confirm">Type DELETE to confirm</label>
                  <input
                    id="delete-confirm" type="text" className="input" value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)} placeholder="DELETE" autoComplete="off"
                  />
                </div>
                <div className="button-row">
                  <button className="btn btn-danger" onClick={handleDeleteAccount} disabled={isLoading}>
                    {isLoading && <span className="spinner small" />}
                    {isLoading ? "Deleting…" : "Confirm Delete Forever"}
                  </button>
                  <button className="btn btn-light" onClick={closeDelete} disabled={isLoading}>Cancel</button>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
