import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLearner,
  noteDrill,
  assessRetention,
  reviewsDue,
  noteTransfer,
  interventionFor,
  shouldEndSession,
  paceTarget
} from '../src/performance/learner.js';
import { exportProgress, importProgress } from '../src/performance/backup.js';
const DAY = 86400000,
  data = (ms = 150) => ({ attempts: 20, errors: 0, samples: Array(16).fill(ms) });
test('retained status requires delayed independent reviews and cannot be earned by immediate repeats', () => {
  const learner = createLearner(),
    now = Date.now(),
    before = { ms: 200, samples: 16, errorRate: 0 };
  noteDrill(learner, 'th', { status: 'faster', before }, before, 'chunk', now);
  assert.equal(assessRetention(learner, { th: data() }, now + 1000).length, 0);
  assert.equal(reviewsDue(learner, now + DAY).length, 1);
  assessRetention(learner, { th: data() }, now + DAY);
  assert.equal(learner.skills.th.state, 'reliable');
  assert.equal(assessRetention(learner, { th: data() }, now + DAY + 1000).length, 0);
  assessRetention(learner, { th: data() }, now + 4 * DAY);
  assert.equal(learner.skills.th.state, 'retained');
});
test('two unsuccessful transfer checks change the selected intervention', () => {
  const learner = createLearner(),
    before = { ms: 200, samples: 16, errorRate: 0.1 };
  for (let i = 0; i < 2; i++) {
    noteDrill(learner, 'th', { status: 'similar', before }, before, 'precision');
    noteTransfer(learner, [{ pattern: 'th', status: 'similar', change: 0 }]);
  }
  assert.notEqual(interventionFor(learner, 'th', before).technique, 'precision');
});
test('intervening practice clears partial delayed-review observations', () => {
  const learner = createLearner(),
    now = 1000,
    before = { ms: 200, samples: 16, errorRate: 0 };
  const partial = count => ({ attempts: count, errors: 0, samples: Array(count).fill(150) });
  noteDrill(learner, 'th', { status: 'similar', before }, before, 'chunk', now);
  assert.deepEqual(assessRetention(learner, { th: partial(3) }, now + DAY), []);
  assert.equal(learner.skills.th.reviewSamples.samples.length, 3);
  noteDrill(learner, 'th', { status: 'similar', before }, before, 'chunk', now + DAY + 1);
  assert.equal(learner.skills.th.reviewSamples, null);
  assert.deepEqual(assessRetention(learner, { th: partial(5) }, now + 2 * DAY + 1), []);
  assert.equal(learner.skills.th.state, 'learning');
  assert.equal(assessRetention(learner, { th: partial(3) }, now + 2 * DAY + 2)[0].passed, true);
});
test('saved review observations must date from after the latest practice', () => {
  const before = { ms: 200, samples: 16, errorRate: 0 },
    now = 1000;
  for (const startedAt of [undefined, now - 1]) {
    const learner = createLearner();
    noteDrill(learner, 'th', { status: 'similar', before }, before, 'chunk', now);
    learner.skills.th.reviewSamples = {
      startedAt,
      attempts: 7,
      errors: 0,
      samples: Array(7).fill(150)
    };
    assert.deepEqual(
      assessRetention(learner, { th: { attempts: 1, errors: 0, samples: [150] } }, now + DAY),
      []
    );
    assert.equal(learner.skills.th.reviewSamples.samples.length, 1);
  }
});
test('successful methods remain preferred despite occasional failed checks', () => {
  const learner = createLearner();
  learner.skills.th = {
    interventions: {
      precision: { successes: 20, failures: 2 },
      chunk: { successes: 0, failures: 1 },
      rhythm: { successes: 0, failures: 1 }
    }
  };
  const method = interventionFor(learner, 'th', { errorRate: 0.05, samples: 20 });
  assert.equal(method.technique, 'precision');
  assert.equal(method.reason, null);
});
test('method selection uses completed outcomes and contextual preference to break ties', () => {
  const learner = createLearner();
  learner.skills.th = { interventions: { precision: { trials: 20, successes: 0, failures: 0 } } };
  assert.equal(interventionFor(learner, 'th', { errorRate: 0.05 }).technique, 'precision');
  learner.skills.th.interventions.chunk = { successes: 5, failures: 1 };
  assert.equal(interventionFor(learner, 'th', { errorRate: 0.05 }).technique, 'chunk');
});
test('repeated endurance failures end the recommendation loop', () => {
  const now = Date.now(),
    rows = Array.from({ length: 2 }, (_, i) => ({
      content: 'prose',
      exercise: 'endurance',
      fade: -15,
      accuracy: 99,
      date: new Date(now - i * 1000).toISOString()
    }));
  assert.ok(shouldEndSession(rows, 'prose', now - 10000, now));
});
test('a fresh lower baseline resets the pace target', () => {
  const now = Date.now(),
    date = offset => new Date(now + offset).toISOString();
  const rows = [
    { content: 'prose', exercise: 'baseline', netWpm: 100, accuracy: 99, date: date(-10000) },
    { content: 'prose', exercise: 'bursts', netWpm: 180, accuracy: 99, date: date(-9000) },
    { content: 'prose', exercise: 'baseline', netWpm: 80, accuracy: 99, date: date(0) }
  ];
  assert.ok(paceTarget(rows, 'prose', now) < 110);
});
test('backup round-trips and rejects modified or unsafe files', async () => {
  const map = new Map([['fortyfive-performance-v1', JSON.stringify({ history: [] })]]),
    storage = {
      getItem: key => map.get(key) ?? null,
      setItem: (key, value) => map.set(key, value),
      removeItem: key => map.delete(key)
    };
  const text = await exportProgress(storage);
  map.clear();
  await importProgress(text, storage);
  assert.ok(map.has('fortyfive-performance-v1'));
  const bad = JSON.parse(text);
  bad.data['fortyfive-performance-v1'] = '{}';
  await assert.rejects(importProgress(JSON.stringify(bad), storage));
});
test('an accuracy intervention can succeed without an increase in speed', () => {
  const learner = createLearner(),
    before = { ms: 200, samples: 16, errorRate: 0.1 };
  noteDrill(learner, 'th', { status: 'similar', before }, before, 'precision');
  noteTransfer(learner, [{ pattern: 'th', status: 'similar', change: 0, errorChange: -8 }]);
  assert.equal(learner.skills.th.interventions.precision.successes, 1);
});
