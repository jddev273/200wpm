// storage.js — localStorage access for Type Rivals.
//
// All game records live under the `keyshift-` prefix in localStorage.
// Reads and writes are guarded: corrupt JSON or unavailable storage
// (private mode, quota) falls back instead of breaking the game, because
// saved records are nice to have and the race must always start.

export function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('keyshift-' + key)) ?? fallback;
  } catch {
    // Silent by design: a corrupt record is indistinguishable from a
    // missing one, and the fallback is the correct recovery for both.
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem('keyshift-' + key, JSON.stringify(value));
  } catch {
    // Silent by design: failing to persist a record must never interrupt
    // a race in progress; the in-memory state stays authoritative.
  }
}
