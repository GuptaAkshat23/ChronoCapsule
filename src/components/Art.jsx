import React, { useId } from "react";

/* The drawings and icons used across the app. */

/** On a green background the green half turns white, so that it stays visible. */
export function Logo({ height = 34, onGreen = false }) {
  return (
    <svg width={height * 0.56} height={height} viewBox="0 0 56 100" aria-hidden="true">
      <path d="M0 28a28 28 0 0 1 56 0v22H0z" fill={onGreen ? "#fff" : "#74d99a"} />
      <path d="M0 50h56v22a28 28 0 0 1-56 0z" fill="#2458c5" />
      <circle cx="28" cy="70" r="17" fill="#fff" />
      <path d="M28 60v10l7 5" stroke="#2458c5" strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** A capsule that fills up as its date gets closer. progress goes from 0 to 1. */
export function CapsuleMeter({ progress }) {
  const clip = useId();
  return (
    <svg className="meter" viewBox="0 0 110 200" role="img" aria-label={`${Math.round(progress * 100)}% of the wait is over`}>
      <defs>
        <clipPath id={clip}><rect x="3" y="3" width="104" height="194" rx="52" /></clipPath>
      </defs>
      <rect x="3" y="3" width="104" height="194" rx="52" fill="#dcf6e5" />
      <g clipPath={`url(#${clip})`}>
        <rect y={197 - 194 * progress} width="110" height="200" fill="#2458c5" />
        <rect y="99" width="110" height="3" fill="#fff" />
        <path d="M22 86V54a32 32 0 0 1 14-26" stroke="#fff" strokeWidth="9" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

/** The large capsule. Open, it is pulled apart with photos coming out. */
export function BigCapsule({ open = false }) {
  const shift = open ? 0 : 80;
  return (
    <svg className="big-capsule" viewBox="0 0 620 420" aria-hidden="true">
      <g transform="rotate(-24 310 210)">
        {open && (
          <>
            <g transform="rotate(12 290 150)">
              <rect x="218" y="96" width="150" height="118" rx="10" fill="#fff" />
              <rect x="230" y="108" width="126" height="80" fill="#9cc3f5" />
            </g>
            <g transform="rotate(-9 325 250)">
              <rect x="250" y="190" width="150" height="118" rx="10" fill="#fff" />
              <rect x="262" y="202" width="126" height="80" fill="#ffd76a" />
            </g>
          </>
        )}
        <g transform={`translate(${shift} 0)`}>
          <path d="M130 100h110v220H130a110 110 0 0 1 0-220z" fill="#2458c5" />
          <path d="M130 100h110v36H130a74 74 0 0 0-74 74H20a110 110 0 0 1 110-110z" fill="#4c7fe6" />
          <rect x="226" y="100" width="14" height="220" fill="#17439f" />
          <circle cx="130" cy="212" r="56" fill="#fff" />
          <path d="M130 176v36l25 16" stroke="#2458c5" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
        <g transform={`translate(${-shift} 0)`}>
          <path d="M400 100h90a110 110 0 0 1 0 220h-90z" fill="#fff" />
          <path d="M400 284h90a74 74 0 0 0 74-74h36a110 110 0 0 1-110 110h-90z" fill="#d5e3fa" />
          <rect x="400" y="100" width="14" height="220" fill="#b9cff5" />
        </g>
      </g>
    </svg>
  );
}

const ICONS = {
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M5 5l14 14M19 5L5 19",
  back: "M19 12H5M11 6l-6 6 6 6",
  next: "M5 12h14M13 6l6 6-6 6",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  plus: "M12 5v14M5 12h14",
  file: "M6 3h8l4 4v14H6zM14 3v4h4",
  play: "M8 5l11 7-11 7z",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  eyeOff: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM4 20L20 4",
};

export function Icon({ name, size = 22 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

export function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}
