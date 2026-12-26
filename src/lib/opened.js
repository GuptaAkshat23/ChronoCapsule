/*
 * Remembers on this device which capsules have been opened, so that the
 * dashboard stops announcing them. Losing the list does no harm.
 */
const KEY = "chronocapsule-opened";

export function getOpenedIds() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

export function markOpened(id) {
  const ids = getOpenedIds();
  if (ids.includes(id)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids, id]));
  } catch {
    // Storage is full or blocked.
  }
}
