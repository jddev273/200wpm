import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accepted,
  enter,
  erase,
  makeCourse,
  makeRun,
  mergeProfile,
  metrics,
  weakest
} from '../keyshift/engine.js';

test('a corrected typo preserves committed text but costs accuracy and the clean-word streak', () => {
  const run = makeRun(['stone', 'road']);
  for (const [i, char] of [...'stx'].entries()) enter(run, char, i * 200);
  assert.equal(accepted(run), 2);
  assert.equal(enter(run, ' ', 790).blocked, true);
  assert.equal(run.index, 0);
  erase(run);
  for (const [i, char] of [...'one '].entries()) enter(run, char, 1000 + i * 120);
  assert.equal(run.index, 1);
  assert.equal(run.chain, 0);
  assert.deepEqual(metrics(run, 6), { chars: 6, wpm: 12, accuracy: 75 });
});

test('every four clean words grants boost and a repeatable course can race against a personal ghost', () => {
  const course = makeCourse('sprint', 23477);
  assert.deepEqual(makeCourse('sprint', 23477), course);
  const run = makeRun(course);
  for (const word of course.slice(0, 8)) for (const char of word + ' ') enter(run, char, 400);
  assert.equal(run.boosts, 2);
  assert.equal(run.bestChain, 8);
  assert.equal(metrics(run, 4).accuracy, 100);
});

test('Weak Keys repeats measured letter pairs and Precision includes mixed input', () => {
  const pairs = mergeProfile(
    { th: { n: 12, e: 1, t: 10, m: 920 } },
    { ou: { n: 4, e: 2, t: 2, m: 510 } }
  );
  assert.equal(weakest(pairs)[0].pair, 'ou');
  const drill = makeCourse('drill', 42, ['ou', 'th']);
  assert(drill.filter(word => word.includes('ou') || word.includes('th')).length >= 360);
  const text = makeCourse('precision', 42).join(' ');
  assert(/[A-Z]/.test(text) && /[0-9]/.test(text) && /[,:;]/.test(text));
});

test('space after a typo still lets the next Backspace remove the error immediately', () => {
  const run = makeRun(['stone', 'end.'], true);
  for (const char of 'stx ') enter(run, char, 30);
  assert.equal(run.typed, 'stx');
  assert.equal(enter(run, 'o', 70).blocked, true);
  assert.equal(run.typed, 'stx');
  erase(run);
  assert.equal(run.typed, 'st');
  for (const char of 'one end') enter(run, char, 90);
  assert.equal(enter(run, '.', 130).finished, true);
  assert.equal(accepted(run), 'stone end.'.length);
});

test('clear word removes the error without altering any completed words', () => {
  const run = makeRun(['canyon', 'pass']);
  for (const char of 'canyon pax ') enter(run, char, 50);
  erase(run, true);
  assert.equal(run.typed, '');
  assert.equal(run.index, 1);
  assert.equal(accepted(run), 7);
  for (const char of 'pass ') enter(run, char, 100);
  assert.equal(accepted(run), 12);
});

test('repeated Backspace protects the correct prefix after clearing a typo', () => {
  const run = makeRun(['stone']);
  for (const char of 'stx') enter(run, char, 50);
  assert.deepEqual(run.error, { char: 'x', expected: 'o', index: 2 });
  assert.equal(erase(run), 'correction');
  assert.equal(erase(run), null);
  assert.equal(erase(run), null);
  assert.equal(run.typed, 'st');
  enter(run, 'o', 80);
  assert.equal(erase(run), 'delete');
  assert.equal(run.typed, 'st');
});

test('an early Space stays highlighted until corrected and Backspace preserves the prefix', () => {
  const run = makeRun(['stone']);
  for (const char of 'st ') enter(run, char, 50);
  assert.deepEqual(run.error, { char: ' ', expected: 'o', index: 2 });
  assert.equal(enter(run, 'o', 80).blocked, true);
  assert.equal(run.typed, 'st');
  assert.equal(erase(run), 'correction');
  assert.equal(erase(run), null);
  assert.equal(run.typed, 'st');
  assert.equal(erase(run, true), 'word');
  assert.equal(run.typed, '');
  assert.equal(run.error, null);
});
