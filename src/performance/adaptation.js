// adaptation.js — practice recommendation logic for the Performance
// trainer. Measures patterns from session data, picks what to practice
// next (with a human-readable reason for every recommendation), and
// checks whether a drill transferred to fresh text.
import { reviewsDue, shouldEndSession } from './learner.js';
import { words } from './content.js';
import { median, rankPatterns, benchmark } from './engine.js';

export const drillPhases = [
  { name: 'Initial check', duration: 20, density: 0.5 },
  { name: 'Targeted practice', duration: 30, density: 0.8 },
  { name: 'Retest', duration: 20, density: 0.5 }
];

export function patternMeasurement(pattern, data) {
  const samples = (data?.samples || []).filter(value => Number.isFinite(value) && value > 0);
  const attempts = data?.attempts || 0,
    errors = data?.errors || 0;
  return {
    pattern,
    ms: samples.length ? median(samples) / (pattern.length - 1) : null,
    samples: samples.length,
    attempts,
    errors,
    errorRate: attempts ? errors / attempts : 0
  };
}

export function compareMeasurements(before, after) {
  const enough = before?.samples >= 8 && after?.samples >= 8 && before.ms > 0 && after.ms > 0;
  if (!enough) return { status: 'insufficient', before, after, change: null, errorChange: null };
  const change = ((after.ms - before.ms) / before.ms) * 100,
    errorChange = (after.errorRate - before.errorRate) * 100;
  const status =
    change <= -5
      ? errorChange > 1
        ? 'accuracy-tradeoff'
        : 'faster'
      : change >= 5
        ? 'slower'
        : 'similar';
  return { status, before, after, change, errorChange };
}

export function choosePracticePattern(
  patterns,
  practice = {},
  now = Date.now(),
  layout = 'qwerty'
) {
  const ranked = rankPatterns(patterns, layout).filter(item =>
      words.some(word => word.includes(item.pattern))
    ),
    confirmed = ranked.filter(
      item =>
        item.samples >= 12 &&
        item.attempts >= 15 &&
        patterns[item.pattern].lastSeen &&
        now - patterns[item.pattern].lastSeen < 14 * 86400000
    );
  // Prefer a measured weakness that has not just been drilled. Keep repetition
  // available without repeatedly prescribing one pattern after every session.
  const available = confirmed.filter(
    item =>
      !practice[item.pattern]?.lastPracticed ||
      now - new Date(practice[item.pattern].lastPracticed).getTime() > 2 * 60 * 60 * 1000
  );
  const selected = (available.length ? available : confirmed).find(
    item => item.relative >= 1.15 || item.errorRate >= 0.02
  );
  return selected
    ? { pattern: selected.pattern, evidence: 'measured', measurement: selected }
    : { pattern: 'th', evidence: 'starter', measurement: null };
}

export function recommendPractice({
  history,
  patterns,
  practice = {},
  content,
  now = Date.now(),
  learner = null,
  layout = 'qwerty'
}) {
  const records = history.filter(item => item.content === content),
    last = records.at(-1);
  const base = benchmark(history, content),
    focus = choosePracticePattern(patterns, practice, now, layout);
  const stop = learner && shouldEndSession(history, content, learner.sessionStartedAt || now, now);
  if (stop) return { exercise: 'baseline', stop: true, reason: stop };
  if (!last)
    return {
      exercise: 'baseline',
      reason: 'Complete a 60-second baseline before selecting a personalized drill.'
    };
  const pending = Object.entries(practice).find(([, item]) => item.pendingTransfer);
  if (last.exercise === 'patterns')
    return {
      exercise: 'baseline',
      reason: pending
        ? `Check ${pending[0].toUpperCase()} in regular text. A faster drill retest does not establish improvement outside that drill.`
        : 'Collect regular-text measurements after the drill. Starter-pattern results alone do not identify a personal weakness.'
    };
  const diagnostic = last.diagnostics;
  const nonLetterErrors =
    diagnostic &&
    Object.entries(diagnostic.categories || {})
      .filter(([kind]) => kind !== 'letters')
      .sort((a, b) => b[1] - a[1])[0];
  if (
    nonLetterErrors?.[1] >= 2 &&
    diagnostic.opportunities?.[nonLetterErrors[0]] &&
    nonLetterErrors[1] / diagnostic.opportunities[nonLetterErrors[0]] >= 0.08
  )
    return {
      exercise: 'precision',
      category: nonLetterErrors[0],
      reason: `${nonLetterErrors[1]} recorded errors across ${diagnostic.opportunities[nonLetterErrors[0]]} ${nonLetterErrors[0]} opportunities. Practice this context even though overall accuracy may be high.`
    };
  if (last.accuracy < 98) {
    if (nonLetterErrors?.[1] >= 3)
      return {
        exercise: 'precision',
        category: nonLetterErrors[0],
        reason: `${nonLetterErrors[1]} error locations involved ${nonLetterErrors[0]}. Practice those contexts before increasing pace.`
      };
    if (focus.evidence === 'measured' && focus.measurement.errorRate >= 0.02)
      return {
        exercise: 'patterns',
        reason: `Last accuracy: ${last.accuracy.toFixed(1)}%. ${focus.pattern.toUpperCase()} had ${(focus.measurement.errorRate * 100).toFixed(1)}% incorrect occurrences across ${focus.measurement.attempts} attempts.`
      };
    return {
      exercise: 'baseline',
      reason: `Last accuracy: ${last.accuracy.toFixed(1)}%. Repeat at a slower pace and reach 98% before increasing the speed target.`
    };
  }
  if (!base)
    return {
      exercise: 'baseline',
      reason: 'A 60-second baseline at 98% accuracy is needed to set a measured speed target.'
    };
  const normal = records
    .filter(item => item.exercise === 'baseline' || item.exercise === 'endurance')
    .at(-1);
  if (!normal || now - new Date(normal.date).getTime() > 24 * 60 * 60 * 1000)
    return {
      exercise: 'baseline',
      reason: 'Refresh the baseline before using older timing measurements to set the next target.'
    };
  const due = learner && reviewsDue(learner, now);
  if (due?.length)
    return {
      exercise: 'review',
      reason: `${due.length} practiced pattern${due.length === 1 ? ' is' : 's are'} due for a delayed review: ${due
        .slice(0, 3)
        .map(item => item.pattern.toUpperCase())
        .join(', ')}.`
    };
  if (
    diagnostic?.wordStartSamples >= 15 &&
    diagnostic.medianWordStart > Math.max(220, (diagnostic.medianWithinWord || 100) * 2.5)
  )
    return {
      exercise: 'rhythm',
      reason: `Median word-start interval was ${Math.round(diagnostic.medianWordStart)}ms, compared with ${Math.round(diagnostic.medianWithinWord)}ms inside words. Practice reading ahead at a controlled pace.`
    };
  if (last.exercise === 'bursts')
    return {
      exercise: 'endurance',
      reason: 'Check whether the short-burst pace carries into a sustained two-minute run.'
    };
  if (last.exercise === 'endurance' && last.fade < -8)
    return {
      exercise: 'endurance',
      reason: `Pace fell ${Math.abs(last.fade).toFixed(0)}% from the first to the last third. Repeat with a more conservative start and compare the finish.`
    };
  if (focus.evidence === 'measured') {
    const lastPractice = practice[focus.pattern]?.lastPracticed;
    if (!lastPractice || now - new Date(lastPractice).getTime() > 2 * 60 * 60 * 1000)
      return {
        exercise: 'patterns',
        reason:
          focus.measurement.relative >= 1.15
            ? `${focus.pattern.toUpperCase()} is ${((focus.measurement.relative - 1) * 100).toFixed(0)}% slower than your measured typical transition, with ${focus.measurement.samples} clean timing samples.`
            : `${focus.pattern.toUpperCase()} had ${(focus.measurement.errorRate * 100).toFixed(1)}% incorrect occurrences across ${focus.measurement.attempts} attempts.`
      };
  }
  if (rankPatterns(patterns, layout).filter(item => item.samples >= 12).length < 3)
    return {
      exercise: 'endurance',
      reason:
        'Collect more regular-text timing samples before prescribing another personalized pattern.'
    };
  return {
    exercise: 'bursts',
    reason: `The clean baseline is ${Math.round(base)} WPM. Use short bursts to test a small increase while maintaining at least 98% accuracy.`
  };
}

export function recordDrill(
  practice,
  pattern,
  before,
  after,
  generalBefore,
  date = new Date().toISOString()
) {
  const entry = (practice[pattern] ||= { checks: [] });
  const check = { ...compareMeasurements(before, after), date };
  entry.checks = [...(entry.checks || []), check].slice(-12);
  entry.lastPracticed = date;
  entry.pendingTransfer =
    generalBefore?.samples >= 8
      ? { before: generalBefore, date, observations: { attempts: 0, errors: 0, samples: [] } }
      : null;
  return check;
}

export function checkTransfer(practice, incoming, date = new Date().toISOString()) {
  const checks = [];
  for (const [pattern, item] of Object.entries(practice)) {
    if (!item.pendingTransfer) continue;
    const observation = incoming[pattern];
    if (!observation) continue;
    const accumulated = item.pendingTransfer.observations || {
      attempts: 0,
      errors: 0,
      samples: []
    };
    accumulated.attempts += observation.attempts;
    accumulated.errors += observation.errors;
    accumulated.samples = [...accumulated.samples, ...observation.samples].slice(-120);
    item.pendingTransfer.observations = accumulated;
    const after = patternMeasurement(pattern, accumulated);
    if (after.samples < 8) continue;
    const check = { ...compareMeasurements(item.pendingTransfer.before, after), date };
    item.transfer = check;
    item.pendingTransfer = null;
    checks.push({ pattern, ...check });
  }
  return checks;
}
