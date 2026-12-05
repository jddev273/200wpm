// util.js — shared pure helpers for the whole project.
//
// This module owns the small numeric/text helpers that used to be
// copy-pasted across the runtime, the KeyShift game, the Vite config and
// the static build script: HTML escaping, the median variants and clamp.
// It must stay dependency-free and environment-neutral (no DOM, no
// localStorage, no import.meta) because node-side tooling
// (vite.config.js, scripts/finalize-static.mjs) imports it alongside the
// browser runtime.

// Escape a value for interpolation into HTML markup or attribute values.
// Nullish input becomes the empty string; every other value is stringified.
const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);
}

// Median of a numeric list, or null for an empty list. The input is not
// mutated. For an even count this is the mean of the two middle values.
export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((x, y) => x - y),
    mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Lower median: the middle value at index floor((n - 1) / 2) of the sorted
// list, or null for an empty list. Keystroke-timing stats use this so a
// reported "median" is always an actually observed sample.
export function lowerMedian(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((x, y) => x - y);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

// Upper median: the middle value at index floor(n / 2) of the sorted list,
// or null for an empty list. For odd counts it equals the median; for even
// counts it is the higher of the two middle values.
export function upperMedian(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((x, y) => x - y);
  return sorted[Math.floor(sorted.length / 2)];
}

// Constrain a value to the inclusive [min, max] range.
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
