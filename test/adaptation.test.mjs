import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareMeasurements,
  patternMeasurement,
  choosePracticePattern,
  recommendPractice,
  recordDrill,
  checkTransfer,
  drillPhases
} from '../src/performance/adaptation.js';
import { mergePatterns } from '../src/performance/engine.js';
const now = Date.now(),
  date = new Date(now).toISOString();
const data = (ms, n = 20, errors = 0) => ({
  attempts: n + 5,
  errors,
  samples: Array(n).fill(ms),
  lastSeen: now
});
const patterns = () => ({ th: data(230), er: data(100, 35), in: data(100, 35), st: data(100, 35) });
const row = (exercise = 'baseline', more = {}) => ({
  exercise,
  content: 'prose',
  accuracy: 99,
  netWpm: 100,
  date,
  ...more
});
const recommend = (history, extra = {}) =>
  recommendPractice({
    history,
    patterns: patterns(),
    practice: {},
    content: 'prose',
    now,
    ...extra
  });

test('recommendation changes with accuracy, measured weakness, fatigue and completed drills', () => {
  assert.equal(recommend([]).exercise, 'baseline');
  assert.equal(recommend([row()]).exercise, 'patterns');
  assert.equal(
    recommend([row('baseline', { accuracy: 95 })], { patterns: {} }).exercise,
    'baseline'
  );
  assert.equal(recommend([row(), row('patterns')]).exercise, 'baseline');
  assert.equal(recommend([row(), row('bursts')]).exercise, 'endurance');
  assert.equal(recommend([row(), row('endurance', { fade: -15 })]).exercise, 'endurance');
  assert.equal(
    recommend([row()], { practice: { th: { lastPracticed: date } } }).exercise,
    'bursts'
  );
});
test('sparse and stale samples are not prescribed as measured weaknesses', () => {
  assert.equal(choosePracticePattern({ th: data(300, 5) }).evidence, 'starter');
  const stale = patterns();
  stale.th.lastSeen = now - 15 * 86400000;
  assert.equal(choosePracticePattern(stale, {}, now).evidence, 'starter');
  assert.equal(choosePracticePattern(patterns(), {}, now).pattern, 'th');
});
test('drill checks use matching sampling mixes and require evidence on both sides', () => {
  assert.equal(drillPhases[0].density, drillPhases[2].density);
  assert.ok(drillPhases[1].density > drillPhases[0].density);
  const before = patternMeasurement('th', data(200, 12)),
    after = patternMeasurement('th', data(160, 12));
  assert.equal(compareMeasurements(before, after).status, 'faster');
  assert.equal(compareMeasurements(before, after).change, -20);
  assert.equal(
    compareMeasurements(before, patternMeasurement('th', data(150, 4))).status,
    'insufficient'
  );
  const tradeoff = patternMeasurement('th', data(150, 12, 3));
  assert.equal(compareMeasurements(before, tradeoff).status, 'accuracy-tradeoff');
});
test('a drill result waits for enough independent regular-text observations', () => {
  const practice = {},
    before = patternMeasurement('th', data(200, 12)),
    after = patternMeasurement('th', data(150, 12));
  recordDrill(practice, 'th', before, after, before, date);
  assert.ok(practice.th.pendingTransfer);
  assert.equal(checkTransfer(practice, { th: data(160, 3) }, date).length, 0);
  assert.ok(practice.th.pendingTransfer);
  const transfer = checkTransfer(practice, { th: data(185, 12) }, date);
  assert.equal(transfer.length, 1);
  assert.equal(practice.th.pendingTransfer, null);
  assert.equal(transfer[0].after.ms, 185);
});
test('recent measurement batches replace old error counts rather than accumulating forever', () => {
  const saved = {};
  const old = now - 31 * 86400000;
  mergePatterns(
    saved,
    { th: { attempts: 20, errors: 10, samples: [300, 300, 300, 300, 300] } },
    old
  );
  mergePatterns(
    saved,
    { th: { attempts: 20, errors: 0, samples: [100, 100, 100, 100, 100] } },
    now
  );
  assert.equal(saved.th.attempts, 20);
  assert.equal(saved.th.errors, 0);
  assert.equal(saved.th.samples.length, 5);
});
test('a weak capitalization rate is detected even when overall accuracy is high', () => {
  const result = recommend([
    row('baseline', {
      accuracy: 99,
      diagnostics: {
        categories: { capitalization: 3, letters: 0 },
        opportunities: { capitalization: 5, letters: 500 }
      }
    })
  ]);
  assert.equal(result.exercise, 'precision');
  assert.equal(result.category, 'capitalization');
});
