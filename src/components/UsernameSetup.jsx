import React, { useState } from "react";
import { auth } from "../firebase";
import { claimUsername, sanitizeUsername, USERNAME_TAKEN } from "../lib/account";
import { Logo } from "./Art";
import Modal from "./Modal";

function UsernameSetup({ onComplete, onSignOut, initialError = null }) {
  const [username, setUsername] = useState("");
  const [error, setError] = useState(initialError);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = sanitizeUsername(username);
    if (clean.length < 3) {
      setError("Username must be at least 3 characters (letters, numbers, underscores only).");
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Not authenticated.");

      if (await claimUsername(user, clean)) {
        onComplete(clean);
      } else {
        setError(USERNAME_TAKEN);
      }
    } catch (err) {
      console.error("Couldn't save the username:", err);
      setError("Couldn't save your username. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal label="Choose a username">
      <Logo height={56} />
      <h2>One last thing</h2>
      <p>Choose a username. It is the name people see on capsules you share, and you can't change it later.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      <form onSubmit={handleSubmit} className="stack">
        <div className="field">
          <label htmlFor="new-username">Username</label>
          <input
            id="new-username" type="text" className="input" value={username} required autoFocus
            onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
            maxLength={24} autoComplete="username" autoCapitalize="none"
          />
          <p className="hint">3 to 24 letters, numbers or underscores.</p>
        </div>
        <button type="submit" disabled={isLoading} className="btn btn-dark btn-big">
          {isLoading && <span className="spinner small" />}
          {isLoading ? "Saving…" : "Save Username"}
        </button>
        <button type="button" onClick={onSignOut} disabled={isLoading} className="link-btn">Sign out</button>
      </form>
    </Modal>
  );
}

export default UsernameSetup;
