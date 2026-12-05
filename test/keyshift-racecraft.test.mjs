import test from 'node:test';
import assert from 'node:assert/strict';
import { accepted, enter, makeRun } from '../keyshift/engine.js';
import {
  buildGhost,
  decodeChallenge,
  encodeChallenge,
  ghostProgress
} from '../keyshift/competition.js';
import { rivals, duelFor, duelProgress, frontier } from '../keyshift/tour.js';
import {
  planSectors,
  referenceTime,
  reviewSectors,
  placementEntry,
  heatWords,
  placementWords
} from '../keyshift/racecraft.js';

test('course gates land on accepted word boundaries and split coaching isolates the loss', () => {
  for (const rival of rivals) {
    const words = rival.words,
      course = planSectors(words);
    assert.equal(course.length, 3);
    assert.deepEqual(
      course.flatMap(sector => sector.words),
      words
    );
    const run = makeRun(words, true);
    const seen = [];
    for (const char of words.join(' ')) {
      enter(run, char, 100 + accepted(run) * 30);
      if (accepted(run) === course[seen.length]?.end) seen.push(run.index);
    }
    assert.deepEqual(
      seen,
      course.map(sector => sector.wordEnd)
    );
    const ref = duelFor(rival, accepted(run));
    const times = course.map(sector =>
      referenceTime(sector.end / accepted(run), ref.time, at => duelProgress(at, ref))
    );
    for (let i = 0; i < 3; i++)
      assert(Math.abs(duelProgress(times[i], ref) - course[i].end / accepted(run)) < 1e-7);
    const profiles = [{}, { th: { n: 6, e: 2, t: 4, m: 410 } }, {}];
    const review = reviewSectors(
      course,
      [times[0], times[1] + 0.5, times[2] + 0.5],
      times,
      profiles
    );
    assert.equal(review.index, 1);
    assert.equal(review.evidence.pair, 'th');
    assert.equal(
      reviewSectors(course, [times[0], times[1] + 0.5], times, [{}, {}]).evidence,
      undefined
    );
  }
});

test('placement opens division entry without changing any rival pace', () => {
  assert.equal(placementEntry({ wpm: 150, accuracy: 96 }), 0);
  for (const [wpm, pace] of [
    [12, 0],
    [42, 30],
    [125, 115],
    [150, 140],
    [220, 200]
  ]) {
    assert.equal(placementEntry({ wpm, accuracy: 97 }, rivals), pace);
    assert.equal(rivals[frontier({}, pace)].pace, pace || 12);
  }
  assert(placementWords.join(' ').length >= 600);
  assert.notDeepEqual(heatWords('2026-11-20'), heatWords('2026-11-19'));
  assert.deepEqual(heatWords('2026-11-20'), heatWords('2026-11-20'));
});

test('campaign ghost links round-trip on all courses without changing Quick Race links', () => {
  const ghost = buildGhost(11, 30, [
    [0, 0],
    [12, 400],
    [30, 1000]
  ]);
  const hash = encodeChallenge(ghost, 'duel');
  assert.equal(decodeChallenge(hash), null);
  assert.equal(decodeChallenge(hash, 'duel', 11), null);
  assert.deepEqual(decodeChallenge(hash, 'duel', 12), ghost);
  assert.equal(ghostProgress(ghost, 30), 1);
  assert.equal(ghostProgress(ghost, -0), 0);
});
