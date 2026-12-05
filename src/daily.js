// daily.js — the daily challenge page: today's test (daily-data.js
// picks the passage by date), its result recording (a capped per-day
// history in localStorage) and the daily share text. Scoring reuses
// the Performance TypingSession.
import { TypingSession } from './performance/engine.js';
import { utcDay, challengeDay, dailyPages, dailyStreak, dailyShare } from './daily-data.js';
import {
  buildDailyShareText,
  copyCardImage,
  downloadCardImage,
  renderShareCard,
  shareAccomplishment,
  shareActionLabel
} from './share-card.js';
import './daily.css';

const $ = id => document.getElementById(id);
const host = $('daily-track'),
  input = $('daily-input'),
  prompt = $('daily-prompt');
const storageKey = '200wpm-daily-v1';
const dateFormat = new Intl.DateTimeFormat('en', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC'
});
const localTime = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short'
});
let day,
  session,
  spans = [],
  shownPage = -1,
  timer = 0,
  result = null,
  lastDailyMeta = null,
  handling = false,
  finishedAt = 0;
function readResults() {
  try {
    const values = JSON.parse(localStorage.getItem(storageKey));
    return values && typeof values === 'object' && !Array.isArray(values) ? values : {};
  } catch {
    return {};
  }
}
function saveResult(score) {
  const results = readResults(),
    old = results[day];
  if (old && (old.wpm > score.wpm || (old.wpm === score.wpm && old.accuracy >= score.accuracy)))
    return false;
  const recent = Object.fromEntries(
    Object.entries({ ...results, [day]: score })
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 400)
  );
  try {
    localStorage.setItem(storageKey, JSON.stringify(recent));
  } catch {
    /* storage unavailable or full: keep running with in-memory state */
  }
  return true;
}
function showHistory() {
  const saved = readResults(),
    today = utcDay(),
    streak = dailyStreak(saved, today),
    best = saved[day];
  $('daily-date').textContent =
    dateFormat.format(new Date(day + 'T00:00:00Z')).toUpperCase() + ' · 60 SECONDS';
  $('daily-streak').textContent =
    day !== today
      ? 'PAST CHALLENGE'
      : streak === 1
        ? '1 DAY STREAK'
        : streak > 1
          ? streak + ' DAY STREAK'
          : 'TODAY’S CHALLENGE';
  $('daily-today').hidden = day === today;
  $('daily-best-tile').hidden = !best;
  if (best) $('daily-best').textContent = best.wpm + ' WPM';
  const rollover = new Date(Date.parse(today + 'T00:00:00Z') + 86400000);
  $('daily-rollover').textContent =
    'Next passage unlocks at ' + localTime.format(rollover) + ' local time.';
  $('daily-archive-date').max = today;
  $('daily-archive-date').value = day;
  const recent = [];
  for (let offset = 1; offset <= 14; offset++) {
    const date = utcDay(new Date(+rollover - (offset + 1) * 86400000));
    if (date < '2026-01-01') break;
    const row = document.createElement('li'),
      link = document.createElement('a'),
      detail = document.createElement('span');
    link.href = dailyShare(location.href, date).url;
    link.textContent = dateFormat.format(new Date(date + 'T00:00:00Z'));
    if (date === day) link.setAttribute('aria-current', 'date');
    detail.textContent = saved[date] ? saved[date].wpm + ' WPM' : 'Open passage';
    row.append(link, detail);
    recent.push(row);
  }
  $('daily-archive-list').replaceChildren(...recent);
}
function focus() {
  if (!host.hidden && !input.disabled) input.focus({ preventScroll: true });
}
function renderText() {
  if (shownPage !== session.pageIndex) {
    shownPage = session.pageIndex;
    spans = Array.from(session.target, char => {
      const span = document.createElement('span');
      span.textContent = char;
      return span;
    });
    const upcoming = document.createElement('span');
    upcoming.className = 'daily-upcoming';
    const nextChunk = session.pages[(session.pageIndex + 1) % session.pages.length] || '';
    const afterChunk =
      session.pages.length > 2
        ? session.pages[(session.pageIndex + 2) % session.pages.length] || ''
        : '';
    upcoming.textContent = (nextChunk + afterChunk).slice(0, 320);
    prompt.replaceChildren(...spans, upcoming);
    $('daily-read').textContent = session.target;
    prompt.scrollTop = 0;
  }
  const cursor = session.alignment.cursor;
  const source = new Set(
    session.alignment.typedMap.filter(x => x?.kind === 'match').map(x => x.ref)
  );
  spans.forEach(
    (span, i) =>
      (span.className =
        i === cursor && session.state !== 'complete'
          ? 'current'
          : source.has(i)
            ? 'correct'
            : i < cursor
              ? 'wrong'
              : '')
  );
  const next = spans[Math.min(cursor, Math.max(0, spans.length - 1))];
  if (next && prompt.clientHeight) {
    const lineHeight = parseFloat(getComputedStyle(prompt).lineHeight) || 36;
    const desired = Math.max(0, next.offsetTop - lineHeight * 0.45);
    if (Math.abs(prompt.scrollTop - desired) > 2) prompt.scrollTop = desired;
  }
}
function updateStats() {
  const data = session.metrics();
  $('daily-time').textContent = String(Math.ceil(Math.max(0, 60 - data.seconds)));
  $('daily-wpm').textContent = data.seconds >= 3 ? String(Math.round(data.netWpm)) : '—';
  $('daily-accuracy').textContent = data.attempts ? data.accuracy.toFixed(1) + '%' : '—';
  $('daily-progress').style.transform = 'scaleX(' + Math.max(0, 1 - data.seconds / 60) + ')';
}
function finish() {
  if (result) return;
  clearInterval(timer);
  timer = 0;
  const data = session.metrics();
  result = { wpm: Math.round(data.netWpm), accuracy: Number(data.accuracy.toFixed(1)) };
  const isNewBest = data.correct > 0 ? saveResult(result) : false;
  const streak = day === utcDay() ? dailyStreak(readResults(), utcDay()) : 0;
  lastDailyMeta = { isNewBest, streak };
  finishedAt = performance.now();
  input.disabled = true;
  renderText();
  updateStats();
  showHistory();
  $('daily-result').hidden = false;
  const summaryParts = [
    isNewBest ? 'New daily best' : null,
    result.wpm + ' WPM',
    result.accuracy + '% accuracy',
    '60 seconds',
    streak > 1 ? streak + '-day streak' : null
  ].filter(Boolean);
  $('daily-result').textContent = summaryParts.join(' · ');
  $('daily-hint').textContent = 'Run complete';
  $('daily-share').textContent = 'Copy result';
  $('daily-copy-card').hidden = false;
  $('daily-copy-card').dataset.highlight = isNewBest ? 'true' : 'false';
  $('daily-copy-card').textContent = isNewBest ? 'Copy best card' : 'Copy card';
  $('daily-card').hidden = false;
  $('daily-post').hidden = false;
  $('daily-post').textContent = shareActionLabel();
}
function tick() {
  if (session.tick() === 'complete') {
    finish();
    return;
  }
  updateStats();
}
function requestedDailyParam() {
  const params = new URLSearchParams(location.search);
  return params.get('daily') || params.get('date');
}
function reset(shouldFocus = false) {
  const parameter = requestedDailyParam();
  day = challengeDay(parameter);
  clearInterval(timer);
  timer = 0;
  session = new TypingSession({ duration: 60, pages: dailyPages(day) });
  shownPage = -1;
  result = null;
  lastDailyMeta = null;
  input.disabled = false;
  input.value = '';
  $('daily-result').hidden = true;
  $('daily-copy-card').hidden = true;
  $('daily-card').hidden = true;
  $('daily-post').hidden = true;
  $('daily-share-fallback').hidden = true;
  $('daily-share').textContent = 'Copy challenge link';
  $('daily-hint').textContent = 'Start typing · Backspace corrects mistakes';
  showHistory();
  renderText();
  updateStats();
  if (shouldFocus) focus();
}
function accept() {
  if (handling || input.disabled) return;
  if (session.state === 'ready' && !requestedDailyParam() && day !== utcDay()) {
    const value = input.value;
    reset();
    input.value = value;
  }
  handling = true;
  const value = input.value.replace(/[\r\n]/g, ' ').slice(0, 600);
  session.input(value);
  if (input.value !== session.value) {
    input.value = session.value;
    input.setSelectionRange(input.value.length, input.value.length);
  }
  renderText();
  if (session.state === 'running' && !timer) {
    $('daily-hint').textContent = 'Test in progress · Backspace corrects mistakes';
    timer = setInterval(tick, 125);
  }
  tick();
  handling = false;
}
input.addEventListener('input', event => {
  if (!event.isComposing) accept();
});
input.addEventListener('compositionend', accept);
for (const name of ['paste', 'drop']) input.addEventListener(name, event => event.preventDefault());
input.addEventListener('click', () =>
  input.setSelectionRange(input.value.length, input.value.length)
);
$('daily-restart').addEventListener('click', () => reset(true));
function dailySharePayload() {
  const base = dailyShare(location.href, day, result);
  if (!result) return { url: base.url, text: base.url, title: '200 WPM Daily', badge: null };
  const rich = buildDailyShareText({
    day,
    wpm: result.wpm,
    accuracy: result.accuracy,
    streak: lastDailyMeta?.streak ?? 0,
    isNewBest: !!lastDailyMeta?.isNewBest,
    url: base.url
  });
  return { ...rich, url: base.url };
}
function buildDailyCardBlob(payload) {
  const streak = lastDailyMeta?.streak ?? 0;
  const subBadge = lastDailyMeta?.isNewBest && streak > 1 ? streak + '-DAY STREAK' : null;
  const metrics = [result.accuracy + '% accuracy', '60 seconds'];
  if (streak > 1) metrics.push(streak + '-day streak');
  return renderShareCard({
    theme: 'forest',
    brand: '200 WPM · DAILY',
    badge: payload.badge,
    subBadge,
    context: dateFormat.format(new Date(day + 'T00:00:00Z')),
    wpm: result.wpm,
    metrics,
    footer: '200wpm.com/?daily=' + day
  });
}
$('daily-share').addEventListener('click', async () => {
  const payload = dailySharePayload();
  const field = $('daily-share-text');
  $('daily-share-fallback').hidden = true;
  try {
    await navigator.clipboard.writeText(payload.text);
    $('daily-hint').textContent = result ? 'Result copied' : 'Challenge link copied';
  } catch {
    field.value = payload.url;
    $('daily-share-fallback').hidden = false;
    field.focus();
    field.select();
  }
});
$('daily-archive-open').addEventListener('click', () => {
  const selected = $('daily-archive-date');
  if (!selected.value || !selected.reportValidity()) return;
  window.location.assign(dailyShare(location.href, selected.value).url);
});
$('daily-copy-card').addEventListener('click', async () => {
  if (!result) return;
  const payload = dailySharePayload();
  const filename = '200wpm-daily-' + day + '.png';
  const blob = await buildDailyCardBlob(payload);
  const outcome = await copyCardImage(blob, filename);
  $('daily-hint').textContent =
    outcome === 'copied'
      ? 'Card copied — paste into Discord, X, or chat.'
      : outcome === 'downloaded'
        ? 'Card saved as PNG.'
        : 'Could not generate card.';
});
$('daily-card').addEventListener('click', async () => {
  if (!result) return;
  const payload = dailySharePayload();
  const filename = '200wpm-daily-' + day + '.png';
  const blob = await buildDailyCardBlob(payload);
  $('daily-hint').textContent = downloadCardImage(blob, filename)
    ? 'PNG saved.'
    : 'Could not generate card.';
});
$('daily-post').addEventListener('click', async () => {
  if (!result) return;
  const payload = dailySharePayload();
  const filename = '200wpm-daily-' + day + '.png';
  const blob = await buildDailyCardBlob(payload);
  const outcome = await shareAccomplishment({
    title: payload.title,
    text: payload.text,
    url: payload.url,
    blob,
    filename
  });
  if (outcome === 'shared') $('daily-hint').textContent = 'Shared.';
});
document.addEventListener('keydown', event => {
  if (host.hidden || !result || event.target.closest?.('dialog')) return;
  if (
    (performance.now() - finishedAt < 650 && (event.key === ' ' || event.key === 'Enter')) ||
    (event.key === ' ' && !event.target.closest?.('button,a,input,select,textarea,summary'))
  ) {
    event.preventDefault();
  }
});
document.addEventListener('daily:open', () => {
  const requested = challengeDay(requestedDailyParam());
  if (day !== requested) reset();
  if (!matchMedia('(pointer: coarse)').matches) focus();
});
document.addEventListener('daily:close', () => {
  if (session.state === 'running') reset();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && session.state === 'running') tick();
});
reset();
