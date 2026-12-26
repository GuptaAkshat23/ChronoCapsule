import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { auth, db } from "../firebase";
import {
  collection, addDoc, Timestamp,
  doc, getDoc, query, where, getDocs,
} from "firebase/firestore";
import { formatDate, minOpenDate, parseDateInput, parseEmails, yearsFromNow } from "../lib/capsules";
import { UploadError, uploadFiles } from "../lib/media";
import { BigCapsule, Icon } from "./Art";

const YEARS = [1, 5, 10];
const IN_QUERY_LIMIT = 10; // emails per Firestore "in" query

export default function CreateCapsule() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [openDate, setOpenDate] = useState("");
  const [files, setFiles] = useState([]);
  const [collaborators, setCollaborators] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState({ step: 0, label: "" }); // 0=idle
  const [error, setError] = useState(null);

  const navigate = useNavigate();
  const currentUser = auth.currentUser;

  const minDate = minOpenDate();

  const steps = ["", "Checking who to share with…", "Uploading your files…", "Sealing the capsule…", "Sealed"];

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!title.trim() || !message.trim()) {
      setError("Please add a name and a message.");
      return;
    }
    if (openDate < minOpenDate()) {
      setError("Choose an opening date, tomorrow or later.");
      return;
    }
    const { emails, invalid } = parseEmails(collaborators, currentUser.email);
    if (invalid.length) {
      setError(`Check the email address: ${invalid.join(", ")}`);
      return;
    }
    setError(null);
    setIsLoading(true);

    try {
      /* Step 1 — get creator username */
      setProgress({ step: 1, label: steps[1] });
      const creatorSnap = await getDoc(doc(db, "users", currentUser.uid));
      const creatorUsername = creatorSnap.exists()
        ? creatorSnap.data().username
        : currentUser.email;

      /* Look up which collaborators already have an account */
      const collaboratorsData = [];
      for (let i = 0; i < emails.length; i += IN_QUERY_LIMIT) {
        const q = query(collection(db, "users"), where("email", "in", emails.slice(i, i + IN_QUERY_LIMIT)));
        const snap = await getDocs(q);
        snap.forEach((d) => collaboratorsData.push({ uid: d.id, email: d.data().email, username: d.data().username }));
      }

      /* Step 2 — upload media */
      setProgress({ step: 2, label: steps[2] });
      const mediaUrls = await uploadFiles(files);

      /* Step 3 — write to Firestore */
      setProgress({ step: 3, label: steps[3] });
      await addDoc(collection(db, "capsules"), {
        creatorId: currentUser.uid,
        creatorEmail: currentUser.email,
        creatorUsername,
        title: title.trim(),
        message: message.trim(),
        openDate: Timestamp.fromDate(parseDateInput(openDate)),
        mediaUrls,
        createdAt: Timestamp.now(),
        collaboratorEmails: emails,
        collaborators: collaboratorsData,
      });

      setProgress({ step: 4, label: steps[4] });
      setTimeout(() => navigate("/dashboard"), 1800);
    } catch (err) {
      console.error(err);
      setError(err instanceof UploadError ? err.message : "Something went wrong. Please try again.");
      setProgress({ step: 0, label: "" });
      // Only on failure: after a success the button must stay off until the page changes.
      setIsLoading(false);
    }
  };

  const [filePreviews, setFilePreviews] = useState([]);
  useEffect(() => {
    const previews = files.map((file) => ({
      url: URL.createObjectURL(file),
      isVideo: file.type.startsWith("video/"),
    }));
    setFilePreviews(previews);
    return () => previews.forEach((p) => URL.revokeObjectURL(p.url));
  }, [files]);

  const addFiles = (e) => {
    const added = Array.from(e.target.files);
    setFiles((current) => [...current, ...added]);
    e.target.value = ""; // so that a removed file can be picked again
  };
  const removeFile = (index) => setFiles((current) => current.filter((_, i) => i !== index));

  if (progress.step === 4) {
    return (
      <main className="hero sealed-now" role="status">
        <div className="hero-text">
          <h1>Sealed</h1>
          <p>{title.trim()} opens on {formatDate(parseDateInput(openDate))}.</p>
        </div>
        <BigCapsule />
      </main>
    );
  }

  return (
    <>
      <div className="title-band green">
        <Link to="/dashboard" className="back"><Icon name="back" /> Capsules</Link>
        <h1>New capsule</h1>
      </div>
      <main className="page narrow">
        <form onSubmit={handleCreate} className="stack roomy" noValidate>
          <div className="field">
            <label htmlFor="title">Name</label>
            <input
              id="title" type="text" className="input" value={title} required maxLength={80}
              onChange={(e) => setTitle(e.target.value)} placeholder="Our first flat"
            />
          </div>

          <div className="field">
            <label htmlFor="message">Message</label>
            <textarea
              id="message" className="input" value={message} required rows={7}
              onChange={(e) => setMessage(e.target.value)} placeholder="What should you remember about today?"
            />
          </div>

          <div className="field">
            <label htmlFor="open-date">Opens on</label>
            <div className="date-row">
              {YEARS.map((years) => {
                const date = yearsFromNow(years);
                return (
                  <button key={years} type="button" className="chip" aria-pressed={openDate === date} onClick={() => setOpenDate(date)}>
                    {years === 1 ? "1 year" : `${years} years`}
                  </button>
                );
              })}
              <input
                id="open-date" type="date" className="input" value={openDate} required min={minDate}
                onChange={(e) => setOpenDate(e.target.value)}
              />
            </div>
            <p className="hint">Once sealed, a capsule can't be changed or opened early.</p>
          </div>

          <div className="field">
            <span className="label" id="files-label">Photos and videos (optional)</span>
            <div className="file-grid">
              {filePreviews.map(({ url, isVideo }, i) => (
                <div key={url} className="file-tile">
                  {isVideo
                    ? <video src={url} muted playsInline preload="metadata" />
                    : <img src={url} alt="" />}
                  <button
                    type="button" className="icon-btn" disabled={isLoading}
                    onClick={() => removeFile(i)} aria-label={`Remove ${files[i]?.name || "file"}`}
                  >
                    <Icon name="close" size={18} />
                  </button>
                </div>
              ))}
              <label className="file-add">
                <input type="file" multiple accept="image/*,video/*" onChange={addFiles} disabled={isLoading} aria-labelledby="files-label" />
                <Icon name="plus" /> {files.length ? "Add more" : "Choose or drop files"}
              </label>
            </div>
          </div>

          <div className="field">
            <label htmlFor="share">Share with (optional)</label>
            <input
              id="share" type="text" className="input" value={collaborators} inputMode="email" autoCapitalize="none"
              onChange={(e) => setCollaborators(e.target.value)} placeholder="friend@example.com, sister@example.com"
            />
            <p className="hint">Separate emails with commas. Anyone without an account will see the capsule once they sign up with that email.</p>
          </div>

          {error && <p className="notice error" role="alert">{error}</p>}

          <button type="submit" disabled={isLoading} className="btn btn-dark btn-big">
            {isLoading && <span className="spinner small" />}
            {isLoading ? progress.label : openDate ? `Seal until ${formatDate(parseDateInput(openDate))}` : "Seal the capsule"}
          </button>
        </form>
      </main>
    </>
  );
}
