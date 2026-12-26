import React, { useState } from "react";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "../firebase";
import { authErrorMessage, refreshEmailVerified } from "../lib/account";

/** Asks the user to confirm their email, which is needed to see shared capsules. */
export default function EmailNotice({ onVerified }) {
  const [status, setStatus] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const user = auth.currentUser;

  const run = async (action) => {
    setIsBusy(true);
    setStatus("");
    try {
      await action();
    } catch (err) {
      console.error("Email confirmation error:", err);
      setStatus(authErrorMessage(err.code));
    } finally {
      setIsBusy(false);
    }
  };

  const send = () => run(async () => {
    await sendEmailVerification(user);
    setStatus("Sent. Open the link in the email, then come back here. Check your spam folder too.");
  });

  const check = () => run(async () => {
    await user.reload();
    if (await refreshEmailVerified(user)) onVerified();
    else setStatus("Your email isn't confirmed yet. Open the link in the email first.");
  });

  return (
    <div className="notice banner stack">
      <p>Confirm that {user?.email} is yours to see capsules that people share with you.</p>
      <div className="button-row">
        <button type="button" className="btn btn-dark" onClick={send} disabled={isBusy}>Send Email</button>
        <button type="button" className="btn btn-light" onClick={check} disabled={isBusy}>I've Confirmed It</button>
      </div>
      {status && <p role="status">{status}</p>}
    </div>
  );
}
