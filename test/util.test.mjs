import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, escapeHtml, lowerMedian, median, upperMedian } from '../src/util.js';

test('escapeHtml escapes every markup-significant character', () => {
  assert.equal(
    escapeHtml(`<a href="x">&'</a>`),
    '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;'
  );
});

test('escapeHtml renders nullish input as empty and stringifies other values', () => {
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(42), '42');
});

test('median returns the middle value for odd counts and the mean of the middle pair for even counts', () => {
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
});

test('median returns null for an empty list and does not mutate its input', () => {
  assert.equal(median([]), null);
  const input = [3, 1, 2];
  median(input);
  assert.deepEqual(input, [3, 1, 2]);
});

test('lowerMedian always returns an observed sample at index floor((n - 1) / 2)', () => {
  assert.equal(lowerMedian([10, 30, 20, 40]), 20);
  assert.equal(lowerMedian([10, 30, 20]), 20);
  assert.equal(lowerMedian([]), null);
});

test('upperMedian returns the higher middle sample for even counts', () => {
  assert.equal(upperMedian([10, 30, 20, 40]), 30);
  assert.equal(upperMedian([10, 30, 20]), 20);
  assert.equal(upperMedian([]), null);
});

test('clamp constrains a value to the inclusive range', () => {
  assert.equal(clamp(5, 1, 10), 5);
  assert.equal(clamp(-3, 1, 10), 1);
  assert.equal(clamp(99, 1, 10), 10);
});
