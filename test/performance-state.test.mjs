import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultPerformanceState, parsePerformanceState } from '../src/performance/state.js';
import {
  formatDiagnosis,
  formatResultCopy,
  formatSpeed,
  textLabels
} from '../src/performance/view-format.js';

test('a missing record parses to the default state with one default profile', () => {
  const state = parsePerformanceState(null);
  assert.deepEqual(state, defaultPerformanceState());
  assert.equal(state.profiles.length, 1);
  assert.equal(state.activeProfile, 'default');
  assert.equal(state.measurementVersion, 3);
});

test('a current-version record keeps its patterns, practice and learners', () => {
  const state = parsePerformanceState({
    measurementVersion: 3,
    patterns: { 'default:qwerty:prose:standard': { th: { attempts: 4 } } },
    practice: { x: 1 },
    learners: { y: 2 },
    history: [{ netWpm: 80, accuracy: 99 }]
  });
  assert.deepEqual(state.patterns, { 'default:qwerty:prose:standard': { th: { attempts: 4 } } });
  assert.deepEqual(state.practice, { x: 1 });
  assert.deepEqual(state.learners, { y: 2 });
  assert.equal(state.history.length, 1);
});

test('a legacy record archives its patterns and starts measurement fresh', () => {
  const state = parsePerformanceState({
    measurementVersion: 1,
    patterns: { th: { attempts: 2 } },
    history: [{ netWpm: 55, accuracy: 97 }]
  });
  assert.deepEqual(state.patterns, {});
  assert.equal(state.legacyArchives.length, 1);
  assert.equal(state.legacyArchives[0].version, 1);
  assert.deepEqual(state.legacyArchives[0].patterns, { th: { attempts: 2 } });
  assert.equal(state.history.length, 1);
});

test('history rows without finite speed and accuracy are dropped and the list is capped', () => {
  const rows = Array.from({ length: 1300 }, (_, i) => ({ netWpm: i, accuracy: 99 }));
  rows.push({ netWpm: NaN, accuracy: 99 }, { netWpm: 50 });
  const state = parsePerformanceState({ measurementVersion: 3, history: rows });
  assert.equal(state.history.length, 1200);
  assert.equal(state.history.at(-1).netWpm, 1299);
});

test('profiles with unknown layouts or non-string fields are filtered out', () => {
  const state = parsePerformanceState({
    measurementVersion: 3,
    profiles: [
      { id: 'a', name: 'Alpha', layout: 'qwerty' },
      { id: 'b', name: 'Beta', layout: 'nope' },
      { id: 7, name: 'Gamma', layout: 'qwerty' }
    ],
    activeProfile: 'a'
  });
  assert.deepEqual(
    state.profiles.map(p => p.id),
    ['a']
  );
  const fallback = parsePerformanceState({ measurementVersion: 3, profiles: [] });
  assert.equal(fallback.profiles.length, 1);
  assert.equal(fallback.profiles[0].id, 'default');
});

test('an unknown level falls back to standard', () => {
  assert.equal(
    parsePerformanceState({ measurementVersion: 3, level: 'extreme' }).level,
    'standard'
  );
  assert.equal(parsePerformanceState({ measurementVersion: 3, level: 'simple' }).level, 'simple');
});

test('formatSpeed renders one decimal for finite values and a dash otherwise', () => {
  assert.equal(formatSpeed(87.26), '87.3');
  assert.equal(formatSpeed(0), '0.0');
  assert.equal(formatSpeed(NaN), '—');
  assert.equal(formatSpeed(undefined), '—');
});

test('formatDiagnosis lists every error type with its count', () => {
  const html = formatDiagnosis({
    errorTypes: { omission: 2, insertion: 1, substitution: 3, transposition: 0 },
    corrections: 4,
    diagnostics: { medianRecovery: null, physicalSamples: 0, wordStartSamples: 0 }
  });
  assert.match(html, /OMISSION <strong>2<\/strong>/);
  assert.match(html, /TRANSPOSITION <strong>0<\/strong>/);
  assert.match(html, /4 deleted characters/);
});

test('formatDiagnosis adds key-timing detail only when enough physical samples exist', () => {
  const sparse = formatDiagnosis({
    errorTypes: {},
    corrections: 0,
    diagnostics: { physicalSamples: 3, medianRecovery: null }
  });
  assert.doesNotMatch(sparse, /Key timing/);
  const rich = formatDiagnosis({
    errorTypes: {},
    corrections: 1,
    diagnostics: {
      physicalSamples: 12,
      medianRecovery: 210.4,
      medianDwell: 80.2,
      medianFlight: 120.6,
      rolloverRate: 0.25,
      wordStartSamples: 9,
      medianWordStart: 300.4,
      medianWithinWord: 150.2
    }
  });
  assert.match(rich, /median correction recovery 210ms/);
  assert.match(rich, /80ms median hold · 121ms median flight · 25% overlapping strokes/);
  assert.match(rich, /Word starts: 300ms median · inside words: 150ms median/);
});

test('textLabels names every practice text kind the view offers', () => {
  assert.deepEqual(Object.keys(textLabels).sort(), ['literary', 'mixed', 'prose', 'words']);
});

const baseRow = {
  accuracy: 99.25,
  remainingErrors: 1,
  rawWpm: 88.5,
  netWpm: 85,
  target: 90,
  firstThird: 80,
  lastThird: 70,
  fade: -12,
  measurement: { samples: 42 }
};
const baseCtx = {
  exercise: 'baseline',
  round: 0,
  focusPattern: 'th',
  phaseName: 'Initial check',
  target: 90,
  baselineWpm: 82.4,
  more: false,
  transferChecks: [],
  reviewOutcomes: []
};

test('formatResultCopy opens with the accuracy line and the working baseline for clean baselines', () => {
  const copy = formatResultCopy(baseRow, baseCtx);
  assert.match(copy, /^99\.25% aligned character accuracy · 1 uncorrected edit · 88\.5 raw WPM\. /);
  assert.match(
    copy,
    /Your working baseline is 82 WPM, the median of your last three clean benchmarks\./
  );
});

test('formatResultCopy warns instead of quoting a baseline when accuracy is under 98', () => {
  const copy = formatResultCopy({ ...baseRow, accuracy: 96 }, baseCtx);
  assert.match(copy, /clean records require 98% accuracy/);
  assert.doesNotMatch(copy, /working baseline/);
});

test('formatResultCopy describes the pattern phase and names the focus pattern', () => {
  const copy = formatResultCopy(baseRow, { ...baseCtx, exercise: 'patterns', round: 1 });
  assert.match(copy, /Initial check: TH\. 42 clean timing samples\./);
  assert.match(copy, /Next, retest with fresh words/);
});

test('formatResultCopy reports endurance fade and advises a conservative start past -8 percent', () => {
  const copy = formatResultCopy(baseRow, { ...baseCtx, exercise: 'endurance' });
  assert.match(copy, /First third: 80\.0 WPM\. Last third: 70\.0 WPM \(-12%\)\./);
  assert.match(copy, /Start a little more conservatively/);
});

test('formatResultCopy appends transfer comparisons and review outcomes verbatim', () => {
  const copy = formatResultCopy(baseRow, {
    ...baseCtx,
    exercise: 'review',
    transferChecks: [{ pattern: 'th', after: { ms: 120.4 }, before: { ms: 150.6 } }],
    reviewOutcomes: [{ pattern: 'qu', state: 'retained', passed: true }]
  });
  assert.match(
    copy,
    /TH in regular text: 120ms per transition, compared with 151ms before practice\./
  );
  assert.match(copy, /QU: retained after a delayed clean check\./);
});
