import test from 'node:test';
import assert from 'node:assert/strict';
import { getPalette, keyColors } from '../src/keyboard-palette.js';

test('day and night palettes are distinct complete color sets', () => {
  const day = getPalette(false);
  const night = getPalette(true);
  assert.notEqual(day.stageBg, night.stageBg);
  assert.notEqual(day.keyFace, night.keyFace);
  assert.equal(day.zones.length, 10);
  assert.equal(night.zones.length, 10);
  for (const palette of [day, night]) {
    for (const key of ['wrongFace', 'targetFace', 'shiftFace', 'keyFace', 'keyMod']) {
      assert.equal(typeof palette[key], 'string', key);
    }
  }
});

test('a wrong-key flash outranks target and shift highlighting', () => {
  const palette = getPalette(false);
  const colors = keyColors(palette, { wrong: true, target: true, shift: true });
  assert.deepEqual(colors, {
    side: palette.wrongSide,
    face: palette.wrongFace,
    ink: palette.wrongInk
  });
});

test('the target highlight outranks the shift highlight', () => {
  const palette = getPalette(true);
  const colors = keyColors(palette, { target: true, shift: true });
  assert.equal(colors.face, palette.targetFace);
  assert.equal(colors.ink, palette.targetInk);
});

test('a shift target uses the shift colors when nothing outranks it', () => {
  const palette = getPalette(false);
  const colors = keyColors(palette, { shift: true });
  assert.deepEqual(colors, {
    side: palette.shiftSide,
    face: palette.shiftFace,
    ink: palette.shiftInk
  });
});

test('resting character keys use face and ink while modifier keys use the mod variants', () => {
  const palette = getPalette(false);
  const character = keyColors(palette, {});
  assert.equal(character.face, palette.keyFace);
  assert.equal(character.ink, palette.keyInk);
  const modifier = keyColors(palette, { hasKey: false });
  assert.equal(modifier.face, palette.keyMod);
  assert.equal(modifier.ink, palette.keyModInk);
  assert.equal(modifier.side, palette.keySide);
});
