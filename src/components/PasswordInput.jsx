import React, { useState } from "react";
import { Icon } from "./Art";

/** A password field with a button that shows what was typed. */
export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password">
      <input {...props} type={visible ? "text" : "password"} className="input" />
      <button type="button" className="icon-btn" onClick={() => setVisible((v) => !v)} aria-label={visible ? "Hide characters" : "Show characters"}>
        <Icon name={visible ? "eyeOff" : "eye"} />
      </button>
    </div>
  );
}
