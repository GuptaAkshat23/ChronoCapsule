import React from "react";
import { Link } from "react-router-dom";
import { BigCapsule, CapsuleMeter, Logo } from "./Art";

const STEPS = [
  { progress: 0.08, title: "Fill it", text: "Write a message and add the photos and videos you want to keep." },
  { progress: 0.5, title: "Seal it", text: "Pick a date. Add the people who should be there when it opens." },
  { progress: 1, title: "Open it", text: "The capsule fills up as the day gets closer. Then it opens for all of you." },
];

export default function Welcome() {
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand"><Logo /> ChronoCapsule</Link>
        <nav className="topbar-links">
          <Link to="/auth" className="btn btn-dark">Sign In</Link>
        </nav>
      </header>
      <main>
        <section className="hero">
          <div className="hero-text">
            <h1>Send a memory to a later you</h1>
            <p>Seal messages, photos and videos in a capsule, and choose the day it opens.</p>
            <Link to="/auth" state={{ tab: "signup" }} className="btn btn-dark btn-big">Make your first capsule</Link>
          </div>
          <BigCapsule open />
        </section>
        <section className="page">
          <h2 className="section-title">How it works</h2>
          <ol className="steps">
            {STEPS.map(({ progress, title, text }) => (
              <li key={title}>
                <CapsuleMeter progress={progress} />
                <div><h3>{title}</h3><p>{text}</p></div>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </>
  );
}
