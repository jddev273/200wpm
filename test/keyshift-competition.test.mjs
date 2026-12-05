import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rivalsFor,
  rivalProgress,
  saveSample,
  encodeChallenge,
  decodeChallenge,
  buildGhost,
  ghostProgress,
  raceGap,
  raceVerdict,
  METERS_PER_CHARACTER
} from '../keyshift/competition.js';
import { duelFor, duelProgress, rivals } from '../keyshift/tour.js';
import { racerDepth, racerOpacity } from '../keyshift/scene.js';

test('shared ghost round-trips and only accepts bounded monotonic race data', () => {
  const points = [[0, 0]];
  saveSample(points, 8, 0.4);
  saveSample(points, 12, 0.3);
  saveSample(points, 24, 1);
  const ghost = buildGhost(2, 24, points);
  assert.deepEqual(decodeChallenge(encodeChallenge(ghost)), ghost);
  assert(ghostProgress(ghost, 10) > 0.39 && ghostProgress(ghost, 10) < 0.41);
  assert.equal(ghostProgress(ghost, 24), 1);
  assert.equal(decodeChallenge(encodeChallenge({ ...ghost, course: 9 })), null);
  assert.equal(
    decodeChallenge(encodeChallenge({ ...ghost, samples: ghost.samples.slice().reverse() })),
    null
  );
  assert.equal(decodeChallenge('#ghost=' + 'a'.repeat(651)), null);
});

test('rivals adjust with target pace and never regress or finish early', () => {
  for (const pace of [25, 40, 250])
    for (const rival of rivalsFor(pace, 245)) {
      let last = 0;
      for (let i = 0; i < 100; i++) {
        const next = rivalProgress(rival, (i / 100) * rival.time);
        assert(next >= last && next < 1);
        last = next;
      }
      assert.equal(rivalProgress(rival, rival.time), 1);
    }
});

test('race radar shows signed course distance relative to the player', () => {
  assert.equal(raceGap(0.6, 0.5, 390), '+39 m');
  assert.equal(raceGap(0.4, 0.5, 390), '−39 m');
  assert.equal(raceGap(0.5, 0.5, 390), 'Even');
  assert.equal(raceGap(0.501, 0.5, 390), 'Even');
  assert.equal(raceGap(1, 0, 390), '+390 m');
});

test('a close rival remains visible and a large gap carries the kart out of the camera', () => {
  const grid = racerDepth(0),
    nearPlane = 12.6;
  assert(racerDepth(-3) < grid && racerDepth(3) > grid);
  assert.equal(racerOpacity(racerDepth(-3), nearPlane), 1);
  assert.equal(racerOpacity(racerDepth(3), nearPlane), 1);
  const fading = racerOpacity(racerDepth(-15), nearPlane);
  assert(fading > 0 && fading < 1);
  assert.equal(racerOpacity(racerDepth(-25), nearPlane), 0);
  assert(racerDepth(100) > racerDepth(25));
  assert.equal(racerOpacity(racerDepth(400), nearPlane), 0);
});

test('27s and 46s leads show the remaining opponent progress and no parked rival kart', () => {
  const rook = duelFor(rivals[0], 100),
    nearPlane = 12.6;
  for (const margin of [27, 46]) {
    const seconds = rook.time - margin,
      progress = duelProgress(seconds, rook);
    const gap = (progress - 1) * 100 * METERS_PER_CHARACTER;
    assert.equal(racerOpacity(racerDepth(gap), nearPlane), 0);
    assert.equal(
      raceVerdict(rook.name, seconds, { time: rook.time, progress }),
      'You finished ' +
        margin.toFixed(2) +
        's ahead of Rook’s finish time. When you crossed, Rook had covered ' +
        Math.floor(progress * 100) +
        '% of the course.'
    );
  }
  assert.equal(
    raceVerdict('Rook', 102, { time: 100, progress: 1 }),
    'You finished 2.00s behind Rook.'
  );
  assert.equal(
    raceVerdict('Rook', 100, { time: 100, progress: 1 }),
    'You finished level with Rook.'
  );
});
