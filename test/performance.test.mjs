import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TypingSession,
  rankPatterns,
  mergePatterns,
  benchmark
} from '../src/performance/engine.js';
import { makePages } from '../src/performance/content.js';

test('a known 100 WPM stream scores 100 over exactly 60 seconds', () => {
  let now = 0;
  const session = new TypingSession({ duration: 60, pages: ['a'.repeat(1000)], now: () => now });
  now = 20000;
  session.tick();
  assert.equal(session.state, 'ready');
  assert.equal(session.seconds(), 0);
  for (let i = 0; i < 500; i++) {
    now = 20000 + i * 120;
    session.input(session.value + 'a');
  }
  now = 80000;
  session.tick();
  const result = session.summary();
  assert.equal(result.netWpm, 100);
  assert.equal(result.rawWpm, 100);
  assert.equal(result.accuracy, 100);
  assert.equal(result.seconds, 60);
  session.input(session.value + 'a', 81000);
  assert.equal(session.metrics().correct, 500);
});
test('errors stay visible, corrections cost time, and retries affect accuracy', () => {
  const session = new TypingSession({ duration: 60, pages: ['abc def '], now: () => 60000 });
  session.input('ax', 0);
  assert.equal(session.value, 'ax');
  assert.equal(session.metrics().remainingErrors, 1);
  session.input('a', 240);
  session.input('ab', 360);
  session.input('abc', 480);
  session.finish();
  const result = session.metrics();
  assert.equal(result.correct, 3);
  assert.equal(result.attempts, 4);
  assert.equal(result.accuracy, 75);
  assert.equal(result.remainingErrors, 0);
  assert.equal(result.corrections, 1);
  assert.equal(result.netWpm, 0.6);
  assert.equal(result.rawWpm, 0.8);
});
test('fixed pages advance only after completion and retain scored characters', () => {
  const session = new TypingSession({ duration: 15, pages: ['ab ', 'cd '] });
  session.input('a', 0);
  assert.equal(session.target, 'ab ');
  session.input('ab ', 200);
  assert.equal(session.pageIndex, 1);
  assert.equal(session.value, '');
  assert.equal(session.metrics(200).correct, 3);
  session.input('c', 300);
  assert.equal(session.metrics(300).correct, 4);
});
test('transition timing excludes long pauses, mistakes and corrections', () => {
  const session = new TypingSession({ duration: 60, pages: ['th th th th th '] });
  let now = 0;
  for (let i = 0; i < 14; i++) {
    const char = session.target[i];
    now += i === 4 ? 2000 : 100;
    session.input(session.value + char, now);
  }
  assert.equal(session.patterns.th.attempts, 5);
  assert.equal(session.patterns.th.samples.length, 4);
  assert.ok(session.patterns.th.samples.every(ms => ms === 100));
  const corrected = new TypingSession({ duration: 60, pages: ['th '] });
  corrected.input('t', 0);
  corrected.input('tx', 100);
  corrected.input('t', 200);
  corrected.input('th', 300);
  assert.equal(corrected.patterns.th.samples.length, 0);
  const missedStart = new TypingSession({ duration: 60, pages: ['th '] });
  missedStart.input('x', 0);
  missedStart.input('xh', 100);
  assert.equal(
    missedStart.patterns.th.errors,
    1,
    'a missed first letter must affect the pattern error measurement'
  );
});
test('ranking uses evidence, normalizes trigram timing and incorporates misses', () => {
  const ranked = rankPatterns({
    th: { attempts: 10, errors: 0, samples: [100, 100, 100, 100, 100] },
    ing: { attempts: 10, errors: 0, samples: [200, 200, 200, 200, 200] },
    st: { attempts: 10, errors: 3, samples: [100, 100, 100, 100, 100] },
    xy: { attempts: 2, errors: 1, samples: [300] }
  });
  assert.equal(ranked[0].pattern, 'st');
  assert.equal(ranked.find(row => row.pattern === 'ing').ms, 100);
  assert.ok(!ranked.some(row => row.pattern === 'xy'));
  const merged = mergePatterns({}, { th: { attempts: 5, errors: 1, samples: [100, 120, 130] } });
  assert.equal(merged.th.attempts, 5);
});
test('benchmarks stay separate from bursts, low-accuracy runs and other text types', () => {
  const history = [
    { exercise: 'baseline', content: 'prose', accuracy: 99, netWpm: 100 },
    { exercise: 'bursts', content: 'prose', accuracy: 99, netWpm: 180 },
    { exercise: 'baseline', content: 'words', accuracy: 99, netWpm: 160 },
    { exercise: 'baseline', content: 'prose', accuracy: 97, netWpm: 140 },
    { exercise: 'baseline', content: 'prose', accuracy: 99, netWpm: 110 },
    { exercise: 'baseline', content: 'prose', accuracy: 99, netWpm: 105 }
  ];
  assert.equal(benchmark(history, 'prose'), 105);
  assert.equal(benchmark(history, 'words'), 160);
});
test('generated passages support long runs and real-word pattern practice', () => {
  const prose = makePages('prose'),
    targeted = makePages('words', ['str']);
  assert.ok(prose.join('').length > 10000);
  assert.ok(prose.every(page => page.endsWith(' ')));
  assert.ok(targeted[0].includes('str'));
  assert.ok(!makePages('words')[0].includes('undefined'));
});

test('batched text carries across passage boundaries without losing characters', () => {
  const session = new TypingSession({ duration: 60, pages: ['ab ', 'cd ', 'ef '] });
  session.input('ab cd ef ', 0);
  assert.equal(session.pageIndex, 3);
  assert.equal(session.metrics(1000).correct, 9);
  assert.equal(session.metrics(1000).attempts, 9);
});
test('physical key events measure rollover without marking it as an error', () => {
  const now = 100;
  const session = new TypingSession({ duration: 60, pages: ['ab '], now: () => now });
  session.keyEvent({ key: 'a', code: 'KeyA', timeStamp: 100 }, 'down');
  session.input('a', 101);
  session.keyEvent({ key: 'b', code: 'KeyB', timeStamp: 160 }, 'down');
  session.input('ab', 161);
  session.keyEvent({ key: 'a', code: 'KeyA', timeStamp: 180 }, 'up');
  session.keyEvent({ key: 'b', code: 'KeyB', timeStamp: 220 }, 'up');
  session.finish();
  const d = session.summary().diagnostics;
  assert.equal(d.medianFlight, -20);
  assert.equal(d.rolloverRate, 1);
  assert.equal(d.medianDwell, 70);
});
