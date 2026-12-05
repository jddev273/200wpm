import test from 'node:test';
import assert from 'node:assert/strict';
import { fingerForKey, shiftHandForKey } from '../src/keyboard3d.js';
import { emulateKeyEvent, keyboardLayout } from '../src/keyboard-layout.js';
import { patternClass } from '../src/performance/layouts.js';
test('number-row and punctuation targets have a keycap and assigned finger', () => {
  const layout = keyboardLayout();
  for (const key of "`1234567890-=[]\\'/") {
    assert.ok(
      layout.some(item => item.key === key),
      'Missing keycap for ' + key
    );
    assert.ok(fingerForKey(key) >= 0, 'Missing finger for ' + key);
  }
  assert.ok(layout.some(item => item.id === 'shift-left'));
  assert.ok(layout.some(item => item.id === 'shift-right'));
});
test('shifted letters and symbols select the opposite shift hand', () => {
  assert.equal(shiftHandForKey('T'), 'right');
  assert.equal(shiftHandForKey('$'), 'right');
  assert.equal(shiftHandForKey('J'), 'left');
  assert.equal(shiftHandForKey('?'), 'left');
  assert.equal(shiftHandForKey('f'), null);
});
test('transition mechanics use the selected layout', () => {
  assert.equal(patternClass('ed', 'qwerty'), 'same-finger');
  assert.notEqual(patternClass('ed', 'dvorak'), 'same-finger');
});
test('Colemak and Dvorak layouts map keycaps, anchors, opposite Shift, and QWERTY emulation accurately', () => {
  for (const [layout, anchors] of [
    ['colemak', ['t', 'n']],
    ['dvorak', ['u', 'h']]
  ]) {
    const keys = keyboardLayout(layout);
    for (const anchor of anchors)
      assert.ok(
        keys.some(k => k.key === anchor && k.anchor),
        `Missing anchor ${anchor} on ${layout}`
      );
    for (const ch of "abcdefghijklmnopqrstuvwxyz`1234567890-=[]\\'/,.;") {
      assert.ok(
        keys.some(k => k.key === ch),
        `Missing ${ch} on ${layout}`
      );
      assert.ok(fingerForKey(ch, layout) >= 0, `Missing finger for ${ch} on ${layout}`);
    }
  }
  // Dvorak quote (") is on left pinky so it uses right Shift; Colemak E is on right middle so it uses left Shift.
  assert.equal(shiftHandForKey('"', 'dvorak'), 'right');
  assert.equal(shiftHandForKey('E', 'colemak'), 'left');
  assert.equal(emulateKeyEvent({ code: 'KeyF', shiftKey: false }, 'colemak'), 't');
  assert.equal(emulateKeyEvent({ code: 'KeyF', shiftKey: true }, 'colemak'), 'T');
  assert.equal(emulateKeyEvent({ code: 'KeyF', shiftKey: false }, 'dvorak'), 'u');
  assert.equal(emulateKeyEvent({ code: 'KeyJ', shiftKey: false }, 'dvorak'), 'h');
  assert.equal(emulateKeyEvent({ code: 'KeyQ', shiftKey: true }, 'dvorak'), '"');
  assert.equal(emulateKeyEvent({ code: 'KeyF', ctrlKey: true }, 'colemak'), null);
});
