/** Turns a Firestore Timestamp (or anything Date accepts) into a Date, or null. */
export function toDate(value) {
  if (!value) return null;
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** A capsule with a missing or unreadable date stays sealed. */
export function isUnlocked(capsule, now = new Date()) {
  const openDate = toDate(capsule?.openDate);
  return openDate !== null && openDate <= now;
}

/** Formats a Date as YYYY-MM-DD in the user's own time zone, as date inputs expect. */
export function toDateInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Reads a date input as midnight in the user's own time zone.
 * new Date("2030-01-01") would mean midnight UTC, which is another moment, and
 * west of Greenwich another day.
 */
export function parseDateInput(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** The earliest date a new capsule can open: tomorrow, as a date input value. */
export function minOpenDate(now = new Date()) {
  return toDateInputValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
}

/** Splits a comma-separated list into unique lower-case emails, without the user's own. */
export function parseEmails(text, ownEmail) {
  const own = ownEmail?.toLowerCase();
  const emails = text
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email && email !== own);
  const unique = [...new Set(emails)];
  return {
    emails: unique,
    invalid: unique.filter((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)),
  };
}
