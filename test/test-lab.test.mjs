import test from 'node:test';
import assert from 'node:assert/strict';
import { LabRun, fallbackQuote, labConfig, labIdentity, labText } from '../src/test-lab-engine.js';
test('custom input preserves code indentation and handles accents', () => {
  const config = labConfig({ mode: 'custom', custom: '  á\t\nx  ' });
  assert.equal(labText(config), 'á    \nx');
  const run = new LabRun(config, 'été');
  run.input('e\u0301', 0);
  run.input('ét', 500);
  run.input('été', 1200);
  assert.equal(run.measure(1300).correct, 3);
  assert.equal(run.reason, 'complete');
});
test('timed tests end exactly at the deadline and retain corrected attempts', () => {
  const run = new LabRun(labConfig({ seconds: 5 }), 'one two three');
  run.input('onx', 10);
  run.input('on', 900);
  run.input('one', 1000);
  run.tick(8000);
  assert.equal(run.end, 5010);
  assert.equal(run.measure(10000).accuracy, 75);
  assert.deepEqual([...run.missed], ['one']);
});
test('stop, expert and master have distinct error rules', () => {
  for (const [difficulty, reason, length] of [
    ['stop', '', 1],
    ['expert', 'error', 4],
    ['master', 'error', 2]
  ]) {
    const run = new LabRun(labConfig({ mode: 'words', difficulty }), 'one two');
    run.input('o', 0);
    run.input('oxe ', 900);
    assert.equal(run.reason, reason);
    assert.equal(run.typed.length, length);
  }
});
test('best attempts are separated by text or scoring configuration', () => {
  const config = labConfig({ mode: 'custom' });
  assert.notEqual(labIdentity(config, 'abc'), labIdentity(config, 'xyz'));
  assert.notEqual(
    labIdentity({ ...config, difficulty: 'expert' }, 'abc'),
    labIdentity(config, 'abc')
  );
  assert.equal(labConfig(null).mode, 'time');
  assert.equal(labText(labConfig({ mode: 'numbers', count: 10 }), () => 0.1).split(' ').length, 10);
});

test('a timed test refills its text and can only complete at the deadline', () => {
  const run = new LabRun(labConfig({ seconds: 5 }), 'one two', () =>
    'three four five '.repeat(12).trim()
  );
  run.input('o', 100);
  run.input('one two three four', 1500);
  assert.equal(run.end, null);
  assert.equal(run.measure(1500).correct, 18);
  run.tick(6000);
  assert.equal(run.end, 5100);
});

test('quote fallback preserves attribution and the chosen size while the library loads', () => {
  assert.equal(fallbackQuote('short', () => 0).source, 'pride');
  assert(fallbackQuote('medium', () => 0).text.length > 150);
  assert(fallbackQuote('long', () => 0).text.length >= 276);
  assert.match(labText(labConfig({ mode: 'code', code: 'rust' })), /fn total/);
});

test('per-second series captures burst speed, delta errors, and keystroke stats', () => {
  const run = new LabRun(labConfig({ mode: 'words', count: 5 }), 'the quick brown fox');
  const target = 'the quick brown fox';
  let now = 1000;
  for (let i = 0; i < target.length; i++) {
    now += 150;
    run.input(target.slice(0, i + 1), now);
    if (i === 7 || i === 14) run.tick(now);
  }
  const stats = run.keystrokeStats();
  assert.equal(stats.medianMs, 150);
  assert(stats.peakWpm > 0);
  assert(run.series.length >= 1);
  assert(Number.isFinite(run.series[0].burst));
  assert.equal(run.series[0].deltaErrors, 0);
});

test('keystroke heatmap aggregation tracks slowest key, error counts, and excludes recovery pauses', () => {
  const run = new LabRun(labConfig({ mode: 'words', count: 4 }), 'bab ab xab');
  const stream = [
    ['b', 100],
    ['ba', 400], // 'a' clean +300ms
    ['bab', 500], // 'b' clean +100ms
    ['bab ', 600],
    ['bab a', 900], // 'a' clean +300ms
    ['bab ab', 1000], // 'b' clean +100ms
    ['bab ab ', 1100],
    ['bab ab y', 1700], // mistake on 'x'
    ['bab ab ', 1800],
    ['bab ab x', 2200], // recovery on 'x' excluded from clean samples
    ['bab ab xa', 2550], // 'a' clean +350ms
    ['bab ab xab', 2650]
  ];
  for (const [val, ts] of stream) run.input(val, ts);
  const stats = run.keystrokeStats();
  assert.equal(run.keyEvidence.get('x').errors, 1);
  assert.equal(run.keyEvidence.get('x').samples.length, 0);
  assert.equal(run.keyEvidence.get('a').samples.length, 2);
  assert.equal(stats.slowestKey.char, 'a');
  assert.equal(stats.slowestKey.median, 300);
});
