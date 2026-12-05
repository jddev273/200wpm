// learner.js — the retention model for practiced patterns.
//
// Owns the spaced-review schedule (1/3/7/14/30 days), drill and transfer
// bookkeeping, and the pace targets that adaptation.js recommends from.
// A pattern only counts as retained after delayed, independent reviews —
// immediate repeats never earn it.
import { median, benchmark } from './engine.js';
const DAY = 86400000;
export const reviewIntervals = [1, 3, 7, 14, 30];
export function createLearner() {
  return { skills: {}, sessionStartedAt: Date.now(), assessments: 0 };
}
export function reviewsDue(learner, now = Date.now()) {
  return Object.entries(learner?.skills || {})
    .filter(([, skill]) => skill.nextReview && skill.nextReview <= now)
    .sort((a, b) => a[1].nextReview - b[1].nextReview)
    .map(([pattern, skill]) => ({ pattern, ...skill }));
}
export function interventionFor(learner, pattern, measurement = {}) {
  const skill = learner?.skills?.[pattern],
    preferred =
      measurement.errorRate >= 0.02
        ? 'precision'
        : ['same-finger', 'row-jump', 'repeated'].includes(measurement.class)
          ? 'chunk'
          : 'rhythm';
  const choices = [
    preferred,
    ...['precision', 'chunk', 'rhythm'].filter(item => item !== preferred)
  ];
  // Smooth the observed success rate so an untried method remains a reasonable
  // alternative, while two failures cannot outweigh a long successful history.
  const successRate = technique => {
    const trials = skill?.interventions?.[technique];
    return (
      ((trials?.successes || 0) + 1) / ((trials?.successes || 0) + (trials?.failures || 0) + 2)
    );
  };
  const technique = choices.reduce((best, item) =>
    successRate(item) > successRate(best) ? item : best
  );
  const trials = skill?.interventions?.[technique],
    duration =
      measurement.samples > 0 && measurement.samples < 12
        ? 45
        : (trials?.failures || 0) > (trials?.successes || 0)
          ? 40
          : 30;
  const instruction = {
    precision:
      'Use a pace that lets you complete the pattern accurately. Check the whole word before moving on.',
    chunk:
      'Practice the highlighted letters as a single movement, then repeat the word before changing its context.',
    rhythm:
      'Alternate the focus words with other words while maintaining an even rhythm. Read the next word before finishing the current one.'
  }[technique];
  return {
    technique,
    duration,
    instruction,
    reason:
      technique !== preferred
        ? 'Trying another practice method based on the recorded transfer checks.'
        : null
  };
}
export function noteDrill(learner, pattern, check, measurement, technique, now = Date.now()) {
  const skill = (learner.skills[pattern] ||= {
    state: 'learning',
    reviewLevel: 0,
    checks: [],
    interventions: {},
    referenceMs: measurement?.ms || check.before?.ms,
    weakness: measurement?.errorRate >= 0.02 ? 'accuracy' : 'speed'
  });
  skill.lastPracticed = now;
  skill.nextReview = now + DAY;
  skill.reviewSamples = null;
  skill.pendingTechnique = technique;
  skill.checks.push({ at: now, status: check.status, kind: 'immediate' });
  skill.checks = skill.checks.slice(-20);
  const intervention = (skill.interventions[technique] ||= {
    trials: 0,
    successes: 0,
    failures: 0
  });
  intervention.trials++;
  if (check.status === 'accuracy-tradeoff') skill.weakness = 'accuracy';
  return skill;
}
export function noteTransfer(learner, checks, now = Date.now()) {
  for (const check of checks) {
    const skill = learner.skills[check.pattern];
    if (!skill) continue;
    skill.checks.push({ at: now, status: check.status, kind: 'transfer', change: check.change });
    skill.checks = skill.checks.slice(-20);
    const method = skill.interventions[skill.pendingTechnique];
    if (method && check.status !== 'insufficient') {
      if (check.status === 'faster' || (check.errorChange <= -1 && (check.change ?? 0) <= 5))
        method.successes++;
      else method.failures++;
    }
    skill.pendingTechnique = null;
  }
}
export function assessRetention(learner, incoming, now = Date.now()) {
  const outcomes = [];
  for (const [pattern, skill] of Object.entries(learner.skills)) {
    if (!skill.nextReview || now < skill.nextReview) continue;
    const data = incoming[pattern];
    if (!data) continue;
    // Older saved buffers have no collection date and cannot establish whether
    // their observations preceded the most recent practice. Start those afresh.
    if (
      !Number.isFinite(skill.reviewSamples?.startedAt) ||
      skill.reviewSamples.startedAt < (skill.lastPracticed || 0)
    )
      skill.reviewSamples = null;
    const pending = (skill.reviewSamples ||= {
      startedAt: now,
      attempts: 0,
      errors: 0,
      samples: []
    });
    pending.attempts += data.attempts;
    pending.errors += data.errors;
    pending.samples.push(...data.samples);
    if (pending.samples.length < 8) continue;
    const ms = median(pending.samples) / (pattern.length - 1),
      errorRate = pending.errors / pending.attempts;
    const limit = (skill.referenceMs || ms) * (skill.weakness === 'accuracy' ? 1.1 : 0.98),
      passed = errorRate <= 0.02 && ms <= limit;
    skill.lastReview = now;
    skill.lastMs = ms;
    skill.reviewSamples = null;
    if (passed) {
      skill.reviewLevel = Math.min(5, (skill.reviewLevel || 0) + 1);
      skill.state = skill.reviewLevel >= 2 ? 'retained' : 'reliable';
      skill.nextReview =
        now + reviewIntervals[Math.min(skill.reviewLevel, reviewIntervals.length - 1)] * DAY;
    } else {
      skill.reviewLevel = Math.max(0, (skill.reviewLevel || 0) - 1);
      skill.state = 'review';
      skill.nextReview = now + DAY;
    }
    skill.checks.push({
      at: now,
      kind: 'delayed',
      status: passed ? 'passed' : 'needs-review',
      ms,
      errorRate
    });
    skill.checks = skill.checks.slice(-20);
    outcomes.push({ pattern, passed, state: skill.state, ms, errorRate });
  }
  learner.assessments = (learner.assessments || 0) + 1;
  return outcomes;
}
export function paceTarget(history, content, now = Date.now()) {
  const base = benchmark(history, content, now);
  if (!base) return null;
  const lastBase = history
    .filter(item => item.content === content && item.exercise === 'baseline' && item.accuracy >= 98)
    .at(-1);
  const rows = history.filter(
    item =>
      item.content === content &&
      item.exercise === 'bursts' &&
      new Date(item.date) >= new Date(lastBase.date)
  );
  const sustainable = Math.min(base, lastBase.netWpm * 1.05);
  let target = sustainable * 1.05;
  for (const row of rows.slice(-12)) {
    if (row.accuracy >= 98 && row.netWpm >= target)
      target = Math.min(target * 1.02, row.netWpm * 1.02);
    else if (row.accuracy < 98) target = sustainable + (target - sustainable) * 0.5;
  }
  return Math.max(5, Math.round(target));
}
export function shouldEndSession(history, content, since, now = Date.now()) {
  const rows = history.filter(
    item =>
      item.content === content &&
      new Date(item.date).getTime() > since &&
      now - new Date(item.date).getTime() < 30 * 60000
  );
  const endurance = rows.filter(item => item.exercise === 'endurance');
  if (endurance.length >= 2 && endurance.slice(-2).every(item => item.fade < -8))
    return 'Two endurance runs showed a pace drop greater than 8%. End this session and reassess after a break.';
  if (rows.length >= 3 && rows.slice(-3).every(item => item.accuracy < 95))
    return 'Accuracy stayed below 95% for three consecutive rounds. End this session instead of increasing the workload.';
  return null;
}
export function learnerOverview(learner, now = Date.now()) {
  return Object.entries(learner.skills)
    .map(([pattern, skill]) => ({
      pattern,
      state: skill.nextReview <= now ? 'review-due' : skill.state,
      nextReview: skill.nextReview,
      lastMs: skill.lastMs,
      checks: skill.checks.length
    }))
    .sort((a, b) => a.nextReview - b.nextReview);
}
