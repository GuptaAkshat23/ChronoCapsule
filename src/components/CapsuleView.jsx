import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { auth, db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { daysUntilOpen, formatDate, isUnlocked, toDate } from "../lib/capsules";
import { loadContent } from "../lib/content";
import { getDisplayUrl, getMediaType } from "../lib/media";
import { markOpened } from "../lib/opened";
import { BigCapsule, Icon } from "./Art";
import EmailNotice from "./EmailNotice";
import MediaThumb from "./MediaThumb";
import Modal from "./Modal";

function MediaViewer({ urls, index, onChange, onClose }) {
  const url = urls[index];
  const type = getMediaType(url);
  const hasPrevious = index > 0;
  const hasNext = index < urls.length - 1;

  useEffect(() => {
    const handleKey = (e) => {
      if (e.target.tagName === "VIDEO") return; // arrows skip through the video
      if (e.key === "ArrowLeft" && hasPrevious) onChange(index - 1);
      if (e.key === "ArrowRight" && hasNext) onChange(index + 1);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [index, hasPrevious, hasNext, onChange]);

  return (
    <Modal label={`Memory ${index + 1} of ${urls.length}`} className="viewer" onClose={onClose}>
      <div className="viewer-bar">
        <button className="icon-btn" onClick={() => onChange(index - 1)} disabled={!hasPrevious} aria-label="Previous"><Icon name="back" /></button>
        <span>{index + 1} of {urls.length}</span>
        <button className="icon-btn" onClick={() => onChange(index + 1)} disabled={!hasNext} aria-label="Next"><Icon name="next" /></button>
        <a href={url} target="_blank" rel="noreferrer">Open original</a>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </div>
      {type === "image" && <img src={getDisplayUrl(url)} alt={`Memory ${index + 1}`} />}
      {type === "video" && <video key={url} src={getDisplayUrl(url)} controls autoPlay />}
      {type === "pdf" && <iframe src={url} title="PDF" />}
      {type === "unknown" && <p>This file can't be shown here. Use "Open original" to see it.</p>}
    </Modal>
  );
}

function Message({ title, children }) {
  return (
    <main className="hero">
      <div className="hero-text">
        <h1>{title}</h1>
        <p>{children}</p>
        <Link to="/dashboard" className="btn btn-dark btn-big">Back to your capsules</Link>
      </div>
      <BigCapsule />
    </main>
  );
}

export default function CapsuleView({ emailVerified, onEmailVerified }) {
  const { capsuleId } = useParams();
  const [capsule, setCapsule] = useState(null);
  const [content, setContent] = useState(null); // message and files
  const [isLoading, setIsLoading] = useState(true);
  const [viewing, setViewing] = useState(null); // index of the enlarged file
  const currentUser = auth.currentUser;

  useEffect(() => {
    const fetchCapsule = async () => {
      setIsLoading(true);
      setCapsule(null);
      setContent(null);
      try {
        const docRef = doc(db, "capsules", capsuleId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const found = { id: docSnap.id, ...docSnap.data() };
          setCapsule(found);
          if (isUnlocked(found)) {
            setContent(await loadContent(found));
            markOpened(found.id);
          }
        } else {
          console.log("No such document!");
        }
      } catch (error) {
        console.error("Error fetching capsule:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCapsule();
  }, [capsuleId, emailVerified]);

  if (isLoading) {
    return <div className="centered" role="status"><span className="spinner" /> Fetching your capsule…</div>;
  }

  if (!capsule) {
    return (
      <>
        {!emailVerified && <EmailNotice onVerified={onEmailVerified} />}
        <Message title="Capsule not found">
          {emailVerified
            ? "It may have been deleted, or the link is wrong."
            : "If someone shared it with you, confirm your email first. Otherwise it may have been deleted, or the link is wrong."}
        </Message>
      </>
    );
  }

  if (!isUnlocked(capsule)) {
    return (
      <Message title="This capsule is still sealed">
        {toDate(capsule.openDate)
          ? `"${capsule.title}" opens on ${formatDate(capsule.openDate)}.`
          : `"${capsule.title}" has no opening date.`}
      </Message>
    );
  }

  if (!content) {
    return <Message title="Couldn't open this capsule">Check your connection and refresh the page. If it was due to open just now, wait a minute first.</Message>;
  }

  const isMe = (uid) => uid === currentUser?.uid;
  const people = [
    { uid: capsule.creatorId, name: capsule.creatorUsername || capsule.creatorEmail },
    ...(capsule.collaborators || []).map((c) => ({ uid: c.uid, name: c.username || c.email })),
  ];
  const media = content.mediaUrls;
  const createdAt = toDate(capsule.createdAt);
  const waited = createdAt ? daysUntilOpen(capsule, createdAt) : null;

  return (
    <>
      <div className="title-band blue">
        <Link to="/dashboard" className="back"><Icon name="back" /> Capsules</Link>
        <h1>{capsule.title}</h1>
        <p>
          {createdAt && `Sealed ${formatDate(createdAt)}, opened ${formatDate(capsule.openDate)}`}
          {waited > 0 && ` after ${waited.toLocaleString()} ${waited === 1 ? "day" : "days"}`}
        </p>
      </div>
      <main className={`opened${media.length ? "" : " no-media"}`}>
        <article className="letter">
          <p className="letter-text">{content.message}</p>
          <ul className="people">
            {people.map(({ uid, name }, i) => (
              <li key={uid}>
                <span className="avatar" aria-hidden="true">{name?.[0]?.toUpperCase()}</span>
                {isMe(uid) ? "You" : name}{i === 0 && people.length > 1 && " (sealed it)"}
              </li>
            ))}
          </ul>
        </article>
        {media.length > 0 && (
          <div className={`media-grid count-${Math.min(media.length, 3)}`}>
            {media.map((url, i) => (
              <button key={url} onClick={() => setViewing(i)}>
                <MediaThumb url={url} alt={`Memory ${i + 1}`} />
              </button>
            ))}
          </div>
        )}
      </main>
      {viewing !== null && (
        <MediaViewer urls={media} index={viewing} onChange={setViewing} onClose={() => setViewing(null)} />
      )}
    </>
  );
}
