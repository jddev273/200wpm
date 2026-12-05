import test from 'node:test';
import assert from 'node:assert/strict';
import { errorMessage, formatClock, keyLabel, resolveRaceAssetPath } from '../keyshift/format.js';
import { load, save } from '../keyshift/storage.js';

test('formatClock renders minutes unpadded and seconds zero-padded', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(9.9), '0:09');
  assert.equal(formatClock(65), '1:05');
  assert.equal(formatClock(600), '10:00');
});

test('keyLabel names the space bar and quotes other characters', () => {
  assert.equal(keyLabel(' '), 'Space');
  assert.equal(keyLabel('a'), '“a”');
  assert.equal(keyLabel(','), '“,”');
});

test('errorMessage names the typed and expected keys', () => {
  assert.equal(
    errorMessage({ char: 'x', expected: 'c' }),
    'Press Backspace · typed “x” instead of “c”'
  );
  assert.equal(
    errorMessage({ char: ' ', expected: 'e' }),
    'Press Backspace · typed Space instead of “e”'
  );
});

test('resolveRaceAssetPath mounts assets under the route the game is served from', () => {
  assert.equal(
    resolveRaceAssetPath('assets/karts/a.png', '/rivals/'),
    '/rivals/assets/karts/a.png'
  );
  assert.equal(
    resolveRaceAssetPath('./assets/karts/a.png', '/keyshift/'),
    '/keyshift/assets/karts/a.png'
  );
  assert.equal(
    resolveRaceAssetPath('/keyshift/assets/karts/a.png', '/rivals/race/'),
    '/rivals/assets/karts/a.png'
  );
  assert.equal(resolveRaceAssetPath('', '/rivals/'), '');
  assert.equal(resolveRaceAssetPath(null, '/rivals/'), '');
});

test('storage round-trips values under the keyshift- prefix', () => {
  const backing = new Map();
  globalThis.localStorage = {
    getItem: key => (backing.has(key) ? backing.get(key) : null),
    setItem: (key, value) => backing.set(key, String(value))
  };
  save('records', { best: 42 });
  assert.equal(backing.has('keyshift-records'), true);
  assert.deepEqual(load('records', {}), { best: 42 });
  assert.deepEqual(load('missing', { fallback: true }), { fallback: true });
});

test('storage falls back instead of throwing when records are corrupt or storage fails', () => {
  globalThis.localStorage = {
    getItem: () => '{not json',
    setItem: () => {
      throw new Error('quota');
    }
  };
  assert.equal(load('records', 'fallback'), 'fallback');
  assert.doesNotThrow(() => save('records', { best: 1 }));
  delete globalThis.localStorage;
});
