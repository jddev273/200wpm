import test from 'node:test';
import assert from 'node:assert/strict';
import { alignInput, diagnoseAlignment } from '../src/performance/alignment.js';
const entries = text => [...text].map((char, i) => ({ char, id: i, at: i * 100 }));
test('one omitted letter leaves the following words correctly aligned', () => {
  const expected = 'the quick brown fox jumps over the lazy dog ',
    typed = 'the quik brown fox jumps over the lazy dog ',
    a = alignInput(expected, typed),
    d = diagnoseAlignment(expected, a, entries(typed));
  assert.equal(a.matches, 43);
  assert.equal(a.edits.length, 1);
  assert.equal(a.edits[0].kind, 'omission');
  assert.equal(d.errors.omission, 1);
  assert.equal(d.patterns.bro.errors, 0);
  assert.equal(d.patterns.dog.errors, 0);
});
test('insertions, substitutions and adjacent transpositions have distinct diagnoses', () => {
  assert.equal(alignInput('the cat ', 'the xcat ').edits[0].kind, 'insertion');
  assert.equal(alignInput('the cat ', 'the cot ').edits[0].kind, 'substitution');
  const transposed = alignInput('the cat ', 'teh cat ');
  assert.equal(transposed.edits[0].kind, 'transposition');
  assert.equal(transposed.edits.length, 1);
});
test('the untyped reference tail is not counted as omitted text', () => {
  const a = alignInput('a longer reference passage ', 'a longer ');
  assert.equal(a.edits.length, 0);
  assert.equal(a.cursor, 9);
});
test('corrected errors do not contaminate neighboring words or clean timing', () => {
  const expected = 'the quick brown ',
    a = alignInput(expected, expected),
    corrected = new Set([7]),
    d = diagnoseAlignment(expected, a, entries(expected), corrected);
  assert.equal(d.patterns.bro.errors, 0);
  assert.equal(d.patterns.bro.samples.length, 1);
  assert.ok(d.patterns.ick.errors > 0);
  assert.equal(d.patterns.ick.samples.length, 0);
});

test('combined insertion and omission do not contaminate the rest of the sentence', () => {
  const expected = 'the quick brown fox jumps ',
    typed = 'the quik brrown fox jumps ',
    a = alignInput(expected, typed),
    d = diagnoseAlignment(expected, a, entries(typed));
  assert.equal(a.distance, 2);
  assert.equal(d.errors.omission, 1);
  assert.equal(d.errors.insertion, 1);
  assert.equal(d.patterns.jum.errors, 0);
});
