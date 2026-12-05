import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TypingSession } from '../src/performance/engine.js';
import { utcDay, challengeDay, dailyPages, dailyStreak, dailyShare } from '../src/daily-data.js';

test('the date pins a global UTC test with a stable opening and enough prose for fast typists', () => {
  const now = new Date('2026-11-20T00:01:00Z');
  assert.equal(utcDay(now), '2026-11-20');
  for (const invalid of ['2026-11-31', '2026-11-21', '2026-1-02', null])
    assert.equal(challengeDay(invalid, now), '2026-11-20');
  const day = challengeDay('2026-11-19', now);
  assert.equal(day, '2026-11-19');
  assert.deepEqual(dailyPages(day), dailyPages('2026-11-19'));
  assert.notEqual(dailyPages(day)[0], dailyPages('2026-11-20')[0]);
  assert(dailyPages(day).join('').length > 3000);
});

test('challenge links pin the passage and scores are included only after a result', () => {
  const a = dailyShare('https://typing.invalid/?foo=bar#performance', '2026-11-19');
  const b = dailyShare('https://typing.invalid/', '2026-11-19', { wpm: 94, accuracy: 98.7 });
  assert.equal(a.url, 'https://typing.invalid/?daily=2026-11-19');
  assert.equal(a.url, b.url);
  assert.match(b.text, /94 WPM · 98\.7% accuracy · 60s/);
  assert.doesNotMatch(a.text, /accuracy/);
});

test('streak allows an unplayed current day and stops at the first missing date', () => {
  const saved = { '2026-11-18': {}, '2026-11-19': {} };
  assert.equal(dailyStreak(saved, '2026-11-20'), 2);
  assert.equal(dailyStreak(saved, '2026-11-21'), 0);
  assert.equal(dailyStreak({ ...saved, '2026-11-20': {} }, '2026-11-20'), 3);
});

test('daily engine starts on input and ends at sixty seconds even with a delayed timer', () => {
  let now = 7000;
  const run = new TypingSession({ duration: 60, pages: dailyPages('2026-11-19'), now: () => now });
  assert.equal(run.tick(), 'ready');
  run.input(run.target.slice(0, 100));
  now += 65000;
  assert.equal(run.tick(), 'complete');
  assert.equal(run.metrics().seconds, 60);
  assert.equal(run.metrics().netWpm, 20);
  assert.equal(run.metrics().accuracy, 100);
});
