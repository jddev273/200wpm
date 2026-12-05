// engine.js — the Performance trainer's typing engine.
//
// TypingSession is a pure, clock-injected state machine that scores a
// passage from timestamped input (see alignment.js for how errors are
// attributed). Also owns pattern ranking/merging across sessions and the
// clean-benchmark calculation. No DOM access.
import { median } from '../util.js';
import { patternClass } from './layouts.js';

export { median };
import { alignInput, diagnoseAlignment } from './alignment.js';
const combinePatterns = (into, source) => {
  for (const [key, item] of Object.entries(source)) {
    const entry = (into[key] ||= { attempts: 0, errors: 0, samples: [] });
    entry.attempts += item.attempts;
    entry.errors += item.errors;
    entry.samples.push(...item.samples);
  }
  return into;
};
const emptyErrors = () => ({ omission: 0, insertion: 0, substitution: 0, transposition: 0 });
export class TypingSession {
  constructor({ duration = 60, pages, now = () => performance.now() }) {
    this.duration = duration;
    this.pages = pages;
    this.now = now;
    this.pageIndex = 0;
    this.value = '';
    this.startedAt = null;
    this.finishedAt = null;
    this.attempts = 0;
    this.completedCorrect = 0;
    this.completedLength = 0;
    this.completedConsumed = 0;
    this.corrections = 0;
    this.events = [];
    this.entries = [];
    this.nextId = 0;
    this.removedCorrect = 0;
    this.completedAttemptCorrect = 0;
    this.completedOmissions = 0;
    this.completedErrors = emptyErrors();
    this.completedPatterns = {};
    this.corrected = new Set();
    this.correctedOmissions = new Set();
    this.correctedEdits = [];
    this.committedCategories = {
      capitalization: 0,
      numbers: 0,
      punctuation: 0,
      spacing: 0,
      letters: 0
    };
    this.opportunities = { capitalization: 0, numbers: 0, punctuation: 0, spacing: 0, letters: 0 };
    this.correctedCategories = {
      capitalization: 0,
      numbers: 0,
      punctuation: 0,
      spacing: 0,
      letters: 0
    };
    this.correctedKeys = new Set();
    this.strokes = [];
    this.down = new Map();
    this.recovery = [];
    this.recoveryStarted = null;
    this.wordStarts = [];
    this.withinWords = [];
    this.previousPageEntry = null;
    this.alignment = alignInput(this.target, '');
  }
  get target() {
    return this.pages[this.pageIndex % this.pages.length];
  }
  get nextKey() {
    return this.target[this.alignment.cursor];
  }
  get state() {
    return this.finishedAt !== null ? 'complete' : this.startedAt === null ? 'ready' : 'running';
  }
  get patterns() {
    return combinePatterns(
      combinePatterns({}, this.completedPatterns),
      diagnoseAlignment(this.target, this.alignment, this.entries, this.corrected).patterns
    );
  }
  seconds(at = this.now()) {
    return this.startedAt === null
      ? 0
      : Math.min(this.duration, Math.max(0, ((this.finishedAt ?? at) - this.startedAt) / 1000));
  }
  eventTime(event) {
    const at = this.now();
    return Number.isFinite(event?.timeStamp) && Math.abs(event.timeStamp - at) < 5000
      ? event.timeStamp
      : at;
  }
  keyEvent(event, type) {
    if (this.state === 'complete' || event.repeat) return;
    const at = this.eventTime(event),
      code = event.code || event.key;
    if (type === 'down' && (event.key.length === 1 || event.key === 'Shift')) {
      const stroke = { key: event.key, code, down: at, up: null, modifier: event.key === 'Shift' };
      this.strokes.push(stroke);
      this.down.set(code, stroke);
    }
    if (type === 'up' && this.down.has(code)) {
      this.down.get(code).up = at;
      this.down.delete(code);
    }
  }
  input(value, at = this.now()) {
    if (this.state === 'complete') return false;
    if (this.startedAt !== null && at >= this.startedAt + this.duration * 1000) {
      this.finish();
      return false;
    }
    if (value === this.value) return false;
    if (this.startedAt === null && value.length) this.startedAt = at;
    let prefix = 0;
    while (
      prefix < this.value.length &&
      prefix < value.length &&
      this.value[prefix] === value[prefix]
    )
      prefix++;
    if (prefix < this.value.length) {
      this.corrections += this.value.length - prefix;
      for (let i = prefix; i < this.entries.length; i++) {
        if (this.alignment.typedMap[i]?.kind === 'match') this.removedCorrect++;
      }
      for (const edit of this.alignment.edits) {
        edit.refs.forEach(index => this.corrected.add(index));
        if (edit.kind === 'omission')
          edit.refs.forEach(index => this.correctedOmissions.add(index));
        const signature = `${this.pageIndex}:${edit.kind}:${edit.refs.join(',')}`;
        if (!this.correctedKeys.has(signature)) {
          this.correctedEdits.push({ ...edit, page: this.pageIndex });
          this.addCategories(this.target, [edit], this.correctedCategories);
          this.correctedKeys.add(signature);
        }
      }
      this.recoveryStarted =
        this.entries
          .slice(prefix)
          .find((entry, index) => this.alignment.typedMap[prefix + index]?.kind !== 'match')?.at ??
        at;
      this.entries.length = prefix;
    }
    for (let i = prefix; i < value.length; i++) {
      this.entries.push({ char: value[i], at, id: this.nextId++ });
      this.attempts++;
    }
    this.value = value;
    this.alignment = alignInput(this.target, value);
    if (
      this.recoveryStarted !== null &&
      value.length > prefix &&
      this.alignment.typedMap.at(-1)?.kind === 'match'
    ) {
      const ms = at - this.recoveryStarted;
      if (ms > 0 && ms <= 10000) this.recovery.push(ms);
      this.recoveryStarted = null;
    }
    // A browser may deliver several characters in one input event. Carry the
    // overflow forward rather than truncating it at a passage boundary.
    for (let guard = 0; guard < 20; guard++) {
      const end = value.startsWith(this.target)
        ? this.target.length - 1
        : this.alignment.typedMap.findIndex(
            (map, index) =>
              map?.kind === 'match' &&
              map.ref === this.target.length - 1 &&
              this.value[index] === ' '
          );
      if (end < 0) break;
      const overflow = this.entries.slice(end + 1);
      this.value = this.value.slice(0, end + 1);
      this.entries = this.entries.slice(0, end + 1);
      this.alignment = alignInput(this.target, this.value);
      this.completePage();
      this.entries = overflow;
      this.value = overflow.map(entry => entry.char).join('');
      value = this.value;
      this.alignment = alignInput(this.target, this.value);
      if (!overflow.length) break;
    }
    this.events.push({
      ms: this.seconds(at) * 1000,
      correct: this.completedCorrect + this.alignment.matches
    });
    return true;
  }
  readDelays() {
    const map = new Map();
    this.alignment.typedMap.forEach((item, i) => {
      if (item?.kind === 'match') map.set(item.ref, this.entries[i]);
    });
    const starts = [],
      inside = [];
    for (const [index, entry] of map) {
      const previous = map.get(index - 1) || (index === 0 ? this.previousPageEntry : null);
      if (!previous || entry.id !== previous.id + 1) continue;
      const dt = entry.at - previous.at;
      if (dt < 8 || dt > 5000) continue;
      if (/[a-z]/i.test(this.target[index]) && (index === 0 || this.target[index - 1] === ' '))
        starts.push(dt);
      else if (/[a-z]/i.test(this.target[index]) && /[a-z]/i.test(this.target[index - 1]))
        inside.push(dt);
    }
    return { starts, inside };
  }
  completePage() {
    const delays = this.readDelays();
    this.wordStarts.push(...delays.starts);
    this.withinWords.push(...delays.inside);
    const diagnosis = diagnoseAlignment(this.target, this.alignment, this.entries, this.corrected);
    combinePatterns(this.completedPatterns, diagnosis.patterns);
    this.completedCorrect += this.alignment.matches;
    this.completedAttemptCorrect += this.alignment.matches;
    this.completedLength += this.value.length;
    this.completedConsumed += this.target.length;
    const omitted = new Set([
      ...this.correctedOmissions,
      ...this.alignment.edits.filter(edit => edit.kind === 'omission').flatMap(edit => edit.refs)
    ]);
    this.completedOmissions += omitted.size;
    for (const kind of Object.keys(this.completedErrors))
      this.completedErrors[kind] += diagnosis.errors[kind];
    this.addCategories(this.target, this.alignment.edits, this.committedCategories);
    this.addOpportunities(this.target, this.opportunities);
    this.previousPageEntry = this.entries.at(-1) || null;
    this.pageIndex++;
    this.value = '';
    this.entries = [];
    this.corrected = new Set();
    this.correctedOmissions = new Set();
    this.alignment = alignInput(this.target, '');
  }
  addOpportunities(reference, counts) {
    for (const char of reference) {
      const category = /[A-Z]/.test(char)
        ? 'capitalization'
        : /[0-9]/.test(char)
          ? 'numbers'
          : /\s/.test(char)
            ? 'spacing'
            : /[^a-zA-Z0-9\s]/.test(char)
              ? 'punctuation'
              : 'letters';
      counts[category]++;
    }
  }
  addCategories(reference, edits, categories) {
    for (const edit of edits) {
      const char = reference[edit.refs[0]] || '';
      const category = /[A-Z]/.test(char)
        ? 'capitalization'
        : /[0-9]/.test(char)
          ? 'numbers'
          : /\s/.test(char)
            ? 'spacing'
            : /[^a-zA-Z0-9\s]/.test(char)
              ? 'punctuation'
              : 'letters';
      categories[category]++;
    }
  }
  tick(at = this.now()) {
    if (this.state === 'running' && at >= this.startedAt + this.duration * 1000) this.finish();
    return this.state;
  }
  finish() {
    if (this.startedAt !== null && this.finishedAt === null)
      this.finishedAt = this.startedAt + this.duration * 1000;
    return this.metrics();
  }
  metrics(at = this.now()) {
    const seconds = this.seconds(at),
      correct = this.completedCorrect + this.alignment.matches;
    const omitted = new Set([
      ...this.correctedOmissions,
      ...this.alignment.edits.filter(edit => edit.kind === 'omission').flatMap(edit => edit.refs)
    ]);
    const denominator = this.attempts + this.completedOmissions + omitted.size;
    const accuracy = denominator
      ? ((this.removedCorrect + this.completedAttemptCorrect + this.alignment.matches) /
          denominator) *
        100
      : 100;
    const errors = { ...this.completedErrors };
    for (const edit of this.alignment.edits) errors[edit.kind]++;
    return {
      seconds,
      correct,
      characters: this.completedLength + this.value.length,
      consumed: this.completedConsumed + this.alignment.cursor,
      attempts: this.attempts,
      accuracy: Math.min(100, accuracy),
      netWpm: seconds ? correct / 5 / (seconds / 60) : 0,
      rawWpm: seconds ? this.attempts / 5 / (seconds / 60) : 0,
      remainingErrors: Object.values(errors).reduce((a, b) => a + b, 0),
      errorTypes: errors,
      corrections: this.corrections
    };
  }
  summary() {
    const metrics = this.metrics(),
      width = this.duration >= 60 ? 10 : 5,
      series = [];
    const progressAt = ms => {
      let value = 0;
      for (const event of this.events) {
        if (event.ms > ms) break;
        value = event.correct;
      }
      return value;
    };
    for (let end = width; end <= this.duration; end += width) {
      const correct = Math.max(0, progressAt(end * 1000) - progressAt((end - width) * 1000));
      series.push({ second: end, wpm: correct / 5 / (width / 60) });
    }
    const third = this.duration / 3,
      first = progressAt(third * 1000) / 5 / (third / 60),
      last =
        Math.max(0, metrics.correct - progressAt((this.duration - third) * 1000)) /
        5 /
        (third / 60);
    const dwell = this.strokes
        .filter(stroke => stroke.up !== null && !stroke.modifier)
        .map(stroke => stroke.up - stroke.down)
        .filter(ms => ms >= 0 && ms < 2000),
      flight = [];
    for (let i = 1; i < this.strokes.length; i++) {
      const previous = this.strokes[i - 1],
        current = this.strokes[i];
      if (
        !previous.modifier &&
        !current.modifier &&
        previous.up !== null &&
        Math.abs(current.down - previous.up) < 1500
      )
        flight.push(current.down - previous.up);
    }
    const delays = this.readDelays(),
      starts = [...this.wordStarts, ...delays.starts],
      inside = [...this.withinWords, ...delays.inside];
    const opportunities = { ...this.opportunities };
    this.addOpportunities(this.target.slice(0, this.alignment.cursor), opportunities);
    const categories = { ...this.committedCategories };
    for (const [key, value] of Object.entries(this.correctedCategories)) categories[key] += value;
    this.addCategories(this.target, this.alignment.edits, categories);
    return {
      ...metrics,
      series,
      firstThird: first,
      lastThird: last,
      fade: first ? ((last - first) / first) * 100 : 0,
      patterns: this.patterns,
      diagnostics: {
        categories,
        opportunities,
        medianWordStart: median(starts),
        medianWithinWord: median(inside),
        wordStartSamples: starts.length,
        readingPauses: starts.filter(ms => ms > 350).length,
        correctedErrors: this.correctedEdits.length,
        medianRecovery: median(this.recovery),
        medianDwell: median(dwell),
        medianFlight: median(flight),
        rolloverRate: flight.length ? flight.filter(ms => ms < 0).length / flight.length : null,
        shiftEvents: this.strokes.filter(stroke => stroke.modifier).length,
        physicalSamples: dwell.length
      }
    };
  }
}
export function rankPatterns(data, layout = 'qwerty') {
  const eligible = Object.entries(data).filter(
    ([pattern, item]) =>
      /^[a-z]{2,3}$/.test(pattern) && item.attempts >= 8 && item.samples.length >= 5
  );
  const typical =
    median(
      eligible.flatMap(([pattern, item]) => item.samples.map(time => time / (pattern.length - 1)))
    ) || 120;
  return eligible
    .map(([pattern, item]) => {
      const kind = patternClass(pattern, layout),
        peers = eligible.filter(
          ([other]) => other !== pattern && patternClass(other, layout) === kind
        );
      const peerTimes = peers.flatMap(([other, row]) =>
        row.samples.map(ms => ms / (other.length - 1))
      );
      const typicalForClass =
        peers.length >= 3 && peerTimes.length >= 30 ? median(peerTimes) : typical;
      const ms = median(item.samples) / (pattern.length - 1),
        errorRate = item.errors / item.attempts,
        relative = ms / typicalForClass;
      const confidence = Math.min(1, item.samples.length / 20);
      const total = eligible
        .filter(([other]) => other.length === pattern.length)
        .reduce((sum, [, row]) => sum + row.attempts, 0);
      const frequency = item.attempts / Math.max(1, total);
      return {
        pattern,
        ms,
        errorRate,
        relative,
        class: kind,
        frequency,
        attempts: item.attempts,
        samples: item.samples.length,
        evidence: item.samples.length >= 12 && item.attempts >= 15 ? 'measured' : 'developing',
        score:
          (Math.max(0, ms - typicalForClass) * (pattern.length - 1) + errorRate * 300) *
          frequency *
          confidence
      };
    })
    .sort((a, b) => b.score - a.score);
}
export function mergePatterns(saved, incoming, at = Date.now()) {
  for (const [pattern, item] of Object.entries(incoming)) {
    const entry = saved[pattern] || { attempts: 0, errors: 0, samples: [] };
    let batches = entry.batches || [];
    if (!batches.length && entry.attempts) {
      const attempts = Math.min(120, entry.attempts);
      batches = [
        {
          attempts,
          errors: Math.round((attempts * entry.errors) / entry.attempts),
          samples: entry.samples.slice(-120),
          at
        }
      ];
    }
    batches = [...batches, { ...item, at }]
      .filter(batch => at - batch.at < 30 * 86400000)
      .slice(-12);
    saved[pattern] = {
      batches,
      attempts: batches.reduce((sum, batch) => sum + batch.attempts, 0),
      errors: batches.reduce((sum, batch) => sum + batch.errors, 0),
      samples: batches.flatMap(batch => batch.samples).slice(-120),
      lastSeen: at
    };
  }
  return saved;
}
export function benchmark(history, content, now = Date.now()) {
  const clean = history.filter(
    item =>
      item.content === content &&
      item.exercise === 'baseline' &&
      item.accuracy >= 98 &&
      (!item.date || now - new Date(item.date).getTime() < 14 * 86400000)
  );
  return clean.length ? median(clean.slice(-3).map(item => item.netWpm)) : null;
}
