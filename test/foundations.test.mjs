import test from 'node:test';
import assert from 'node:assert/strict';
import {
  foundationStages,
  introducedKeysFor,
  makeFoundationRounds,
  recordFoundationLesson,
  foundationReviews
} from '../src/foundations.js';

test('early lessons rehearse all new keys before mixing in previous keys across QWERTY, Colemak, and Dvorak', () => {
  for (const layout of ['qwerty', 'colemak', 'dvorak']) {
    const intro = introducedKeysFor(layout);
    assert.equal(foundationStages(layout).length, 11);
    for (const random of [() => 0, () => 0.95]) {
      for (let stage = 0; stage < 7; stage++) {
        const rounds = makeFoundationRounds(stage, {}, undefined, random, {}, layout);
        const available = new Set(intro.slice(0, stage + 1).join('') + ' ');
        assert.equal(rounds.length, 3);
        for (const key of intro[stage])
          assert.ok(
            rounds[0].includes(key),
            `${layout} lesson ${stage + 1} warm-up missing ${key}`
          );
        for (const round of rounds)
          for (const key of round)
            assert.ok(available.has(key), `${layout} unexpected ${key} in lesson ${stage + 1}`);
      }
    }
  }
});

test('all eleven completed lessons can progress in one pass with optional review', () => {
  const course = { unlocked: 0, completed: [] },
    now = 100000;
  for (let stage = 0; stage < 11; stage++) {
    const accuracy = stage === 0 ? 99.2 : stage === 3 ? 85 : 100;
    const assessment = recordFoundationLesson(
      course,
      stage,
      { accuracy },
      { j: { attempts: 20, misses: 2 } },
      undefined,
      now
    );
    assert.equal(assessment.ready, true);
    assert.equal(assessment.retrySuggested, accuracy < 95);
    assert.equal(course.unlocked, Math.min(10, stage + 1));
    assert.ok(course.completed.includes(stage));
  }
  assert.deepEqual(foundationReviews(course, now), []);
  assert.equal(foundationReviews(course, now + 86400000).length, 11);
});

test('already completed and out-of-order lessons preserve course state', () => {
  const course = {
    unlocked: 2,
    completed: [0, 1],
    mastery: { 0: { cleanRuns: 2, coverage: {}, reviewLevel: 1, nextReview: 10, state: 'ready' } }
  };
  recordFoundationLesson(course, 3, { accuracy: 100 }, {}, undefined, 20);
  assert.equal(course.unlocked, 2);
  recordFoundationLesson(course, 2, { accuracy: 100 }, {}, undefined, 20);
  assert.equal(course.unlocked, 4);
  recordFoundationLesson(course, 0, { accuracy: 100 }, {}, undefined, 20);
  assert.equal(course.unlocked, 4);
  assert.equal(course.mastery[0].state, 'retained');
  assert.equal(course.completed.length, 4);
});

test('a personalized round focuses on its requested key', () => {
  const focus = ['q', 'z', 'x'];
  const rounds = makeFoundationRounds(7, {}, focus, () => 0.9);
  assert.equal(rounds.length, 3);
  rounds.forEach((round, index) =>
    assert.ok(round.split(' ').every(word => word.includes(focus[index])))
  );
});
