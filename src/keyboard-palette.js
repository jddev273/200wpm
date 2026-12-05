// keyboard-palette.js — color model for the 3D keyboard guide.
//
// Owns the day/night palettes and the per-key color selection used by
// keyboard3d.js. Pure data and pure functions: no canvas, no DOM, so the
// state-to-color mapping (wrong > target > shift > normal) is unit-tested
// directly instead of only being visible in a rendered frame.

export function getPalette(night) {
  return night
    ? {
        stageBg: '#131a16',
        chassis: '#1b241f',
        chassisBorder: '#2a3830',
        plate: '#151d18',
        keySide: '#0f1512',
        keyFace: '#222e27',
        keyMod: '#1b2520',
        keyBorder: '#2f3e36',
        keyInk: '#e6eee8',
        keyModInk: '#93a69a',
        bump: '#6d8777',
        targetFace: '#eab34b',
        targetSide: '#a57219',
        targetInk: '#1c1408',
        shiftFace: '#3d8b66',
        shiftSide: '#23593f',
        shiftInk: '#f4fbf7',
        wrongFace: '#d95748',
        wrongSide: '#8c2d23',
        wrongInk: '#fff7f5',
        handFill: '#d2e6d9',
        handShade: '#9ab8a6',
        handStroke: '#f0f8f3',
        handAlpha: 0.21,
        handStrokeAlpha: 0.44,
        handDetail: '#ffffff',
        activeFingerFill: '#f5be54',
        activeFingerStroke: '#ffe19c',
        activeFingerAlpha: 0.44,
        shiftFingerFill: '#47b07d',
        shiftFingerStroke: '#9be8c1',
        shiftFingerAlpha: 0.44,
        arc: '#f0be60',
        zones: [
          '#d9826d',
          '#cfa855',
          '#68b083',
          '#5aa3b3',
          '#5aa3b3',
          '#68b083',
          '#cfa855',
          '#d9826d',
          '#7f95bc',
          '#7f95bc'
        ]
      }
    : {
        stageBg: '#f3f1e9',
        chassis: '#e6e2d6',
        chassisBorder: '#d2cdc0',
        plate: '#dbd7ca',
        keySide: '#c9c4b5',
        keyFace: '#fdfcf8',
        keyMod: '#eceae1',
        keyBorder: '#d9d5c8',
        keyInk: '#1c2520',
        keyModInk: '#5c665e',
        bump: '#8b968a',
        targetFace: '#f4be58',
        targetSide: '#c58a24',
        targetInk: '#241808',
        shiftFace: '#265941',
        shiftSide: '#173b2a',
        shiftInk: '#f6faf7',
        wrongFace: '#e15c4c',
        wrongSide: '#a9372a',
        wrongInk: '#fff8f7',
        handFill: '#3b5748',
        handShade: '#1d3227',
        handStroke: '#1e3429',
        handAlpha: 0.16,
        handStrokeAlpha: 0.36,
        handDetail: '#1e3429',
        activeFingerFill: '#e89924',
        activeFingerStroke: '#8f5206',
        activeFingerAlpha: 0.38,
        shiftFingerFill: '#246b49',
        shiftFingerStroke: '#12402a',
        shiftFingerAlpha: 0.38,
        arc: '#b86e0c',
        zones: [
          '#c86d58',
          '#b58d3d',
          '#4d8b65',
          '#3d7d8c',
          '#3d7d8c',
          '#4d8b65',
          '#b58d3d',
          '#c86d58',
          '#5e7194',
          '#5e7194'
        ]
      };
}

// Colors for one keycap given its current state. Precedence is strict:
// a wrong-key flash outranks the target highlight, which outranks the
// shift highlight, which outranks the resting colors. Keys without a
// character (modifiers) use the mod variants for face and ink.
export function keyColors(
  palette,
  { wrong = false, target = false, shift = false, hasKey = true } = {}
) {
  if (wrong) return { side: palette.wrongSide, face: palette.wrongFace, ink: palette.wrongInk };
  if (target) return { side: palette.targetSide, face: palette.targetFace, ink: palette.targetInk };
  if (shift) return { side: palette.shiftSide, face: palette.shiftFace, ink: palette.shiftInk };
  return {
    side: palette.keySide,
    face: hasKey ? palette.keyFace : palette.keyMod,
    ink: hasKey ? palette.keyInk : palette.keyModInk
  };
}
