// view-format.js — pure presentation helpers for the Performance view.
//
// Everything here turns session data into display strings/HTML fragments
// without touching the DOM or storage, so the exact wording and number
// formatting of results, diagnoses and history rows is unit-tested
// directly. view.js owns the DOM; this module owns the text.

export const textLabels = {
  prose: 'Prose',
  words: 'English words',
  mixed: 'Mixed text',
  literary: 'Literary prose'
};

export const formatSpeed = value => (Number.isFinite(value) ? value.toFixed(1) : '—');

export function formatDiagnosis(row) {
  const types = row.errorTypes || {};
  let html = `<div class="diagnosis-types">${['omission', 'insertion', 'substitution', 'transposition'].map(key => `<span>${key.toUpperCase()} <strong>${types[key] || 0}</strong></span>`).join('')}</div>`;
  const d = row.diagnostics;
  if (d) {
    html += `<p>${row.corrections} deleted characters${d.medianRecovery !== null ? ` · median correction recovery ${Math.round(d.medianRecovery)}ms` : ''}</p>`;
    if (d.physicalSamples >= 10)
      html += `<p>Key timing: ${Math.round(d.medianDwell)}ms median hold · ${Math.round(d.medianFlight)}ms median flight · ${Math.round(d.rolloverRate * 100)}% overlapping strokes. Overlap is not counted as an error.</p>`;
    if (d.wordStartSamples >= 8)
      html += `<p>Word starts: ${Math.round(d.medianWordStart)}ms median · inside words: ${Math.round(d.medianWithinWord)}ms median.</p>`;
  }
  return html;
}

// The full result narrative for a finished session: the base accuracy
// line plus one appended paragraph per exercise kind, transfer checks
// and review outcomes. Pure string assembly — view.js supplies the
// session context, this function owns the wording.
export function formatResultCopy(
  row,
  {
    exercise,
    round,
    focusPattern,
    phaseName,
    target,
    baselineWpm,
    more,
    transferChecks,
    reviewOutcomes
  }
) {
  let copy = `${row.accuracy.toFixed(2)}% aligned character accuracy · ${row.remainingErrors} uncorrected edit${row.remainingErrors === 1 ? '' : 's'} · ${formatSpeed(row.rawWpm)} raw WPM. `;
  if (exercise === 'baseline')
    copy +=
      row.accuracy >= 98
        ? `Your working baseline is ${Math.round(baselineWpm)} WPM, the median of your last three clean benchmarks. The recommended exercise below uses your current measurements.`
        : 'This result is saved, but clean records require 98% accuracy. Ease back enough to make the next attempt cleaner.';
  if (exercise === 'patterns') {
    copy += `${phaseName}: ${focusPattern.toUpperCase()}. ${row.measurement.samples} clean timing samples. ${round === 0 ? 'Next, practice the same pattern at a higher frequency.' : round === 1 ? 'Next, retest with fresh words using the same sampling mix as the initial check.' : 'The comparison below describes this drill only. A regular-text check is needed to assess transfer.'}`;
  }
  if (exercise === 'bursts')
    copy += `${Number.isFinite(row.target) && row.accuracy >= 98 && row.netWpm >= row.target ? 'Clean target hit. ' : row.accuracy < 95 ? 'The target has eased back to favor accuracy. ' : ''}Burst target after this result: ${target ?? 'unavailable until a baseline'} WPM. ${more ? 'Take about 15 seconds to recover before starting again.' : 'Keep short burst results separate from your sustained benchmark.'}`;
  if (exercise === 'endurance')
    copy += `First third: ${formatSpeed(row.firstThird)} WPM. Last third: ${formatSpeed(row.lastThird)} WPM (${row.fade >= 0 ? '+' : ''}${row.fade.toFixed(0)}%). ${row.fade < -8 ? 'Start a little more conservatively and aim for a steadier finish.' : 'The next recommendation uses the pace change and accuracy.'}`;
  if (transferChecks.length)
    copy +=
      ' ' +
      transferChecks
        .map(
          check =>
            `${check.pattern.toUpperCase()} in regular text: ${Math.round(check.after.ms)}ms per transition, compared with ${Math.round(check.before.ms)}ms before practice. This is an observed comparison, not proof of a training effect.`
        )
        .join(' ');
  if (reviewOutcomes.length)
    copy +=
      ' ' +
      reviewOutcomes
        .map(
          item =>
            `${item.pattern.toUpperCase()}: ${item.state}${item.passed ? ' after a delayed clean check' : '; another review is scheduled'}.`
        )
        .join(' ');
  return copy;
}
