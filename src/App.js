import React, { useState, useEffect, useRef } from "react";
import { Routes, Route, Link, NavLink, useNavigate, Navigate, useLocation } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import { claimUsername, refreshEmailVerified, USERNAME_TAKEN } from "./lib/account";

import Welcome from "./components/Welcome";
import AuthPage from "./components/AuthPage";
import Dashboard from "./components/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import CreateCapsule from "./components/CreateCapsule";
import CapsuleView from "./components/CapsuleView";
import Settings from "./components/Settings";
import UsernameSetup from "./components/UsernameSetup";
import { Icon, Logo } from "./components/Art";

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [username, setUsername] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [needsUsername, setNeedsUsername] = useState(false);
  const [usernameError, setUsernameError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [navOpen, setNavOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  // The username typed on the sign-up form. It is saved once the account exists,
  // because only signed-in users should be able to look usernames up.
  const pendingUsername = useRef(null);

  /* ── Auth state listener ── */
  useEffect(() => {
    let latestUser;
    const unsub = onAuthStateChanged(auth, async (user) => {
      latestUser = user;
      const wantedUsername = pendingUsername.current;
      pendingUsername.current = null;

      let name = "";
      let missing = false;
      let problem = null;
      let verified = false;
      if (user) {
        name = user.email;
        try {
          verified = await refreshEmailVerified(user);
        } catch (err) {
          console.error("Couldn't check the email confirmation:", err);
        }
        try {
          const snap = await getDoc(doc(db, "users", user.uid));
          if (snap.exists()) {
            name = snap.data().username;
          } else {
            missing = true;
          }
        } catch (err) {
          console.error("Couldn't load the profile:", err);
          missing = Boolean(wantedUsername); // a new account can't have one yet
        }
        if (missing && wantedUsername) {
          try {
            if (await claimUsername(user, wantedUsername)) {
              name = wantedUsername;
              missing = false;
            } else {
              problem = USERNAME_TAKEN;
            }
          } catch (err) {
            console.error("Couldn't save the username:", err);
            problem = "Your account was created, but the username wasn't saved. Please try again.";
          }
        }
      }

      if (latestUser !== user) return; // signed out or switched account meanwhile
      setCurrentUser(user);
      setUsername(name);
      setEmailVerified(verified);
      setNeedsUsername(missing);
      setUsernameError(problem);
      setLoading(false);
    });
    return unsub;
  }, []);

  /* ── Each page starts at the top, with the menu closed ── */
  useEffect(() => {
    setNavOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/auth");
    } catch (err) {
      console.error("Sign-out error:", err);
    }
  };

  const emailProps = { emailVerified, onEmailVerified: () => setEmailVerified(true) };

  if (loading) {
    return <div className="centered" role="status" aria-label="Loading"><span className="spinner" /></div>;
  }

  return (
    <>
      {needsUsername && (
        <UsernameSetup
          initialError={usernameError}
          onComplete={(name) => { setUsername(name); setNeedsUsername(false); }}
          onSignOut={handleLogout}
        />
      )}

      {currentUser && (
        <header className="topbar">
          <Link to="/dashboard" className="brand"><Logo /> ChronoCapsule</Link>
          <button
            className="icon-btn menu-btn" onClick={() => setNavOpen((v) => !v)}
            aria-label="Menu" aria-expanded={navOpen} aria-controls="main-menu"
          >
            <Icon name={navOpen ? "close" : "menu"} />
          </button>
          <nav id="main-menu" className={`topbar-links collapsible${navOpen ? " open" : ""}`}>
            <NavLink to="/dashboard">Capsules</NavLink>
            <NavLink to="/settings">Settings</NavLink>
            <button className="link-btn" onClick={handleLogout}>Sign Out</button>
            <Link to="/create-capsule" className="btn btn-dark">New Capsule</Link>
          </nav>
        </header>
      )}

      <Routes>
        <Route path="/" element={currentUser ? <Navigate to="/dashboard" replace /> : <Welcome />} />
        <Route
          path="/auth"
          element={
            currentUser
              ? <Navigate to={location.state?.from || "/dashboard"} replace />
              : <AuthPage onUsernameChosen={(name) => { pendingUsername.current = name; }} />
          }
        />
        <Route
          path="/dashboard"
          element={<ProtectedRoute currentUser={currentUser}><Dashboard user={currentUser} username={username} {...emailProps} /></ProtectedRoute>}
        />
        <Route
          path="/create-capsule"
          element={<ProtectedRoute currentUser={currentUser}><CreateCapsule /></ProtectedRoute>}
        />
        <Route
          path="/capsule/:capsuleId"
          element={<ProtectedRoute currentUser={currentUser}><CapsuleView {...emailProps} /></ProtectedRoute>}
        />
        <Route
          path="/settings"
          element={<ProtectedRoute currentUser={currentUser}><Settings /></ProtectedRoute>}
        />
        <Route path="*" element={<Navigate to={currentUser ? "/dashboard" : "/"} />} />
      </Routes>
    </>
  );
}
