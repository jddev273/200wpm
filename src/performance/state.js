// state.js — persisted state for the Performance trainer.
//
// Owns the shape of the `fortyfive-performance-v1` localStorage record and
// the migration rules that read older versions forward. The storage key and
// field semantics are a compatibility contract (see CONTRIBUTING): exports
// from older builds must keep loading, so parsePerformanceState is pure
// and unit-tested, and loadPerformanceState is the only function here that
// touches localStorage.
import { layouts } from './layouts.js';

export const PERFORMANCE_STORAGE_KEY = 'fortyfive-performance-v1';

export const defaultPerformanceState = () => ({
  history: [],
  measurementVersion: 3,
  legacyArchives: [],
  patterns: {},
  practice: {},
  learners: {},
  targets: {},
  seen: {},
  profiles: [{ id: 'default', name: 'Default keyboard', layout: 'qwerty' }],
  activeProfile: 'default',
  level: 'standard'
});

export function parsePerformanceState(item) {
  if (!item) return defaultPerformanceState();
  const current = item.measurementVersion === 3,
    base = defaultPerformanceState();
  const profiles = Array.isArray(item.profiles)
    ? item.profiles.filter(
        profile =>
          typeof profile.id === 'string' &&
          typeof profile.name === 'string' &&
          layouts[profile.layout]
      )
    : base.profiles;
  return {
    ...base,
    history: Array.isArray(item.history)
      ? item.history
          .filter(row => Number.isFinite(row.netWpm) && Number.isFinite(row.accuracy))
          .slice(-1200)
      : [],
    legacyArchives: [
      ...(item.legacyArchives || []),
      ...(!current && item.patterns
        ? [{ version: item.measurementVersion || 1, patterns: item.patterns }]
        : [])
    ],
    legacyPatterns: item.legacyPatterns || null,
    patterns: current ? item.patterns || {} : {},
    practice: current ? item.practice || {} : {},
    learners: current ? item.learners || {} : {},
    seen: item.seen || {},
    profiles: profiles.length ? profiles : base.profiles,
    activeProfile: item.activeProfile || 'default',
    level: ['simple', 'standard'].includes(item.level) ? item.level : 'standard'
  };
}

export function loadPerformanceState() {
  try {
    return parsePerformanceState(
      JSON.parse(localStorage.getItem(PERFORMANCE_STORAGE_KEY) || 'null')
    );
  } catch {
    // Corrupt or unavailable storage must never block the trainer: start
    // from a clean state and let the next persist overwrite the bad record.
    return defaultPerformanceState();
  }
}
