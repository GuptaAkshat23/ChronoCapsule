import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { authErrorMessage, sanitizeUsername } from "../lib/account";
import { BigCapsule, GoogleLogo, Logo } from "./Art";
import PasswordInput from "./PasswordInput";

/* ─── Rate-limit helper (client-side guard) ─────────────────────── */
const attempts = {};
function isRateLimited(key, maxAttempts = 5, windowMs = 60_000) {
  const now = Date.now();
  if (!attempts[key]) attempts[key] = [];
  attempts[key] = attempts[key].filter((t) => now - t < windowMs);
  if (attempts[key].length >= maxAttempts) return true;
  attempts[key].push(now);
  return false;
}

/*
 * App listens for the sign-in, loads the profile and leaves this page, so the
 * handlers below keep the loading state on success.
 */
export default function AuthPage({ onUsernameChosen }) {
  const location = useLocation();
  const [tab, setTab] = useState(location.state?.tab === "signup" ? "signup" : "login"); // "login" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  /* ── Email login ── */
  const handleLogin = async (e) => {
    e.preventDefault();
    if (isRateLimited(email)) {
      setError("Too many login attempts. Please wait a minute.");
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(authErrorMessage(err.code));
      setIsLoading(false);
    }
  };

  /* ── Email sign-up ── */
  const handleSignUp = async (e) => {
    e.preventDefault();
    const clean = sanitizeUsername(username);
    if (clean.length < 3) {
      setError("Username must be at least 3 characters (letters, numbers, underscores).");
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      onUsernameChosen(clean);
      const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      // The dashboard offers to send it again, so a failure here is no problem.
      sendEmailVerification(user).catch((err) => console.error("Couldn't send the email:", err));
    } catch (err) {
      onUsernameChosen(null);
      setError(authErrorMessage(err.code));
      setIsLoading(false);
    }
  };

  /* ── Google sign-in ── */
  const handleGoogle = async () => {
    setError(null);
    setIsLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(authErrorMessage(err.code));
      setIsLoading(false);
    }
  };

  const switchTab = (t) => {
    setTab(t);
    setError(null);
    setEmail("");
    setPassword("");
    setUsername("");
  };

  const isLogin = tab === "login";

  return (
    <div className="auth">
      <aside className="auth-art">
        <Link to="/" className="brand"><Logo onGreen /> ChronoCapsule</Link>
        <BigCapsule />
        <p>Seal it today. Open it when the day comes.</p>
      </aside>

      <main className="auth-main">
        <div className="auth-form">
          <h1>{isLogin ? "Welcome back" : "Start your vault"}</h1>

          <div className="tabs">
            <button type="button" aria-pressed={isLogin} onClick={() => switchTab("login")}>Sign In</button>
            <button type="button" aria-pressed={!isLogin} onClick={() => switchTab("signup")}>Create Account</button>
          </div>

          {error && <p className="notice error" role="alert">{error}</p>}

          <form onSubmit={isLogin ? handleLogin : handleSignUp} className="stack" noValidate>
            {!isLogin && (
              <div className="field">
                <label htmlFor="username">Username</label>
                <input
                  id="username" type="text" className="input" value={username} required
                  onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                  maxLength={24} autoComplete="username" autoCapitalize="none"
                />
                <p className="hint">3 to 24 letters, numbers or underscores. You can't change it later.</p>
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email" type="email" className="input" value={email} required
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com" autoComplete="email"
              />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <PasswordInput
                id="password" value={password} required minLength={6}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isLogin ? "" : "At least 6 characters"}
                autoComplete={isLogin ? "current-password" : "new-password"}
              />
            </div>
            <button type="submit" disabled={isLoading} className="btn btn-dark btn-big">
              {isLoading && <span className="spinner small" />}
              {isLoading
                ? (isLogin ? "Signing in…" : "Creating account…")
                : (isLogin ? "Sign In" : "Create Account")}
            </button>
          </form>

          <p className="divider">or</p>
          <button type="button" onClick={handleGoogle} disabled={isLoading} className="btn btn-light btn-big">
            <GoogleLogo /> Continue with Google
          </button>
        </div>
      </main>
    </div>
  );
}
