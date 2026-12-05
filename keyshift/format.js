// format.js — pure display formatting for Type Rivals.
//
// Clock text, key labels, error prompts and race-asset paths, extracted
// from game.js so the exact strings a player sees are unit-tested without
// a DOM. game.js owns the race; this module owns how race values read.

// Race clock as m:ss (minutes are not padded, seconds always are).
export const formatClock = seconds =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

// How a key is named in prompts: the space bar gets its name, every other
// character is quoted.
export const keyLabel = char => (char === ' ' ? 'Space' : `“${char}”`);

// The prompt shown after a mistyped character.
export function errorMessage({ char, expected }) {
  return `Press Backspace · typed ${keyLabel(char)} instead of ${keyLabel(expected)}`;
}

// Resolve a race asset path against the mount the game is served from:
// the public /rivals/ route or the legacy /keyshift/ path.
export function resolveRaceAssetPath(path, pathname) {
  if (!path) return '';
  const base = pathname.startsWith('/rivals') ? '/rivals/assets/' : '/keyshift/assets/';
  return path.replace(/^(?:\.\/|\/keyshift\/|\/rivals\/)?assets\//, base);
}
