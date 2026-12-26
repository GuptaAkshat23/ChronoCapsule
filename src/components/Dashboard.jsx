import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { db } from "../firebase";
import {
  collection, query, where, onSnapshot,
} from "firebase/firestore";
import { deleteCapsule } from "../lib/api";
import { daysUntilOpen, formatDate, isUnlocked, toDate, waitProgress } from "../lib/capsules";
import { getMediaCount, loadContent } from "../lib/content";
import { getOpenedIds } from "../lib/opened";
import { BigCapsule, CapsuleMeter, Icon } from "./Art";
import EmailNotice from "./EmailNotice";
import MediaThumb from "./MediaThumb";
import Modal from "./Modal";

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

function countdown(capsule, now) {
  const days = daysUntilOpen(capsule, now);
  if (days === null) return "No opening date";
  if (days === 0) return "Opens today";
  if (days === 1) return "Opens tomorrow";
  return `${plural(days, "day")} to go`;
}

/** Previews of an open capsule. The files of a sealed one can't be loaded. */
function Thumbs({ capsule }) {
  const [urls, setUrls] = useState([]);
  const count = getMediaCount(capsule);

  useEffect(() => {
    if (!count) return;
    let isCurrent = true;
    loadContent(capsule)
      .then((content) => isCurrent && setUrls(content.mediaUrls.slice(0, 3)))
      .catch((err) => console.error("Couldn't load the previews:", err));
    return () => { isCurrent = false; };
  }, [capsule, count]);

  return urls.length > 0 && (
    <div className="thumbs">{urls.map((url) => <MediaThumb key={url} url={url} />)}</div>
  );
}

export default function Dashboard({ user, username, emailVerified, onEmailVerified }) {
  const [ownedCapsules, setOwnedCapsules] = useState([]);
  const [sharedCapsules, setSharedCapsules] = useState([]);
  const [ownedLoaded, setOwnedLoaded] = useState(false);
  const [sharedLoaded, setSharedLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [toDelete, setToDelete] = useState(null); // capsule
  const [deleteError, setDeleteError] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [openedIds] = useState(getOpenedIds);

  /* ── Unlock capsules while the page stays open ── */
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const onError = (setLoaded) => (err) => {
    console.error("Couldn't load capsules:", err);
    setLoadError(true);
    setLoaded(true);
  };

  /* ── Real-time capsule listeners ── */
  useEffect(() => {
    if (!user?.uid) return;
    const q1 = query(collection(db, "capsules"), where("creatorId", "==", user.uid));
    const unsub1 = onSnapshot(q1, (snap) => {
      setOwnedCapsules(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setOwnedLoaded(true);
    }, onError(setOwnedLoaded));

    return unsub1;
  }, [user]);

  /* Shared capsules need a confirmed email, or the database refuses the request */
  useEffect(() => {
    if (!user?.uid) return;
    if (!emailVerified) {
      setSharedLoaded(true);
      return;
    }
    const q2 = query(collection(db, "capsules"), where("collaboratorEmails", "array-contains", user.email));
    const unsub2 = onSnapshot(q2, (snap) => {
      setSharedCapsules(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setSharedLoaded(true);
    }, onError(setSharedLoaded));

    return unsub2;
  }, [user, emailVerified]);

  const closeDelete = () => { setToDelete(null); setDeleteError(false); };

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(false);
    try {
      await deleteCapsule(toDelete.id);
      closeDelete();
    } catch (err) {
      console.error("Couldn't delete the capsule:", err);
      setDeleteError(true);
    } finally {
      setIsDeleting(false);
    }
  };

  const allCapsules = useMemo(() => {
    const combined = [...ownedCapsules, ...sharedCapsules];
    const unique = Array.from(new Map(combined.map((c) => [c.id, c])).values());
    return unique.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  }, [ownedCapsules, sharedCapsules]);

  const isLoading = !ownedLoaded || !sharedLoaded;
  const time = (value) => toDate(value)?.getTime() ?? Infinity; // no date: last
  const unlocked = allCapsules
    .filter((c) => isUnlocked(c, now))
    .sort((a, b) => time(b.openDate) - time(a.openDate));
  const sealed = allCapsules
    .filter((c) => !isUnlocked(c, now))
    .sort((a, b) => (time(a.openDate) < time(b.openDate) ? -1 : 1));

  const ready = unlocked.find((c) => !openedIds.includes(c.id));
  const next = sealed.find((c) => toDate(c.openDate));

  /* What a card says about its contents, without giving any of them away. */
  const details = (capsule) => {
    const files = getMediaCount(capsule);
    const people = capsule.collaboratorEmails?.length || 0;
    const from = capsule.creatorId === user.uid
      ? (people ? `shared with ${plural(people, "person").replace("persons", "people")}` : "just you")
      : `from ${capsule.creatorUsername || capsule.creatorEmail}`;
    return `${files ? plural(files, "file") : "Message only"}, ${from}`;
  };

  const deleteButton = (capsule) => capsule.creatorId === user.uid && (
    <button className="icon-btn" onClick={() => setToDelete(capsule)} aria-label={`Delete ${capsule.title}`}>
      <Icon name="trash" size={20} />
    </button>
  );

  if (isLoading) {
    return <div className="centered" role="status"><span className="spinner" /> Loading your capsules…</div>;
  }

  return (
    <main>
      {!emailVerified && <EmailNotice onVerified={onEmailVerified} />}

      {loadError && (
        <p className="notice error banner" role="alert">
          Some capsules couldn't be loaded. Check your connection and refresh the page.
        </p>
      )}

      {allCapsules.length === 0 && !loadError && (
        <section className="hero">
          <div className="hero-text">
            <h1>Your vault is empty</h1>
            <p>Seal a first memory, {username || "friend"}, and pick the day you want to see it again.</p>
            <Link to="/create-capsule" className="btn btn-dark btn-big">Create Your First Capsule</Link>
          </div>
          <BigCapsule />
        </section>
      )}

      {ready ? (
        <section className="hero">
          <div className="hero-text">
            <p>Ready to open</p>
            <h1>{ready.title}</h1>
            <p>Sealed {formatDate(ready.createdAt)}. {details(ready)}.</p>
            <Link to={`/capsule/${ready.id}`} className="btn btn-dark btn-big">Open Capsule</Link>
          </div>
          <BigCapsule open />
        </section>
      ) : next && (
        <section className="hero">
          <div className="hero-text">
            <p>Next to open</p>
            <h1>{countdown(next, now)}</h1>
            <p>{next.title} opens on {formatDate(next.openDate)}.</p>
          </div>
          <BigCapsule />
        </section>
      )}

      {sealed.length > 0 && (
        <section className="page">
          <div className="section-head">
            <h2 className="section-title">Sealed ({sealed.length})</h2>
            <p>Each capsule fills as its date gets closer</p>
          </div>
          <ul className="sealed-grid">
            {sealed.map((capsule) => (
              <li key={capsule.id}>
                <CapsuleMeter progress={waitProgress(capsule, now)} />
                <div className="card-row">
                  <h3>{capsule.title}</h3>
                  {deleteButton(capsule)}
                </div>
                {toDate(capsule.openDate) && <p>Opens {formatDate(capsule.openDate)}</p>}
                <p className="accent">{countdown(capsule, now)}</p>
                <p className="hint">{details(capsule)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {unlocked.length > 0 && (
        <section className="page">
          <h2 className="section-title">Open ({unlocked.length})</h2>
          <ul className="open-grid">
            {unlocked.map((capsule) => (
              <li key={capsule.id}>
                <Thumbs capsule={capsule} />
                <div className="card-row">
                  <h3><Link to={`/capsule/${capsule.id}`}>{capsule.title}</Link></h3>
                  {deleteButton(capsule)}
                </div>
                <p>Opened {formatDate(capsule.openDate)}</p>
                <p className="hint">{details(capsule)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {toDelete && (
        <Modal label="Delete this capsule?" onClose={closeDelete}>
          <h2>Delete this capsule?</h2>
          <p><strong>{toDelete.title}</strong> will be gone for you and everyone it is shared with. This can't be undone.</p>
          {deleteError && <p className="notice error" role="alert">Couldn't delete the capsule. Please try again.</p>}
          <div className="modal-actions">
            <button className="btn btn-light" onClick={closeDelete}>Cancel</button>
            <button className="btn btn-danger" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting && <span className="spinner small" />} {isDeleting ? "Deleting…" : "Delete Forever"}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
