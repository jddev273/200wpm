// main.js — application shell for the home page and Foundations course.
//
// Owns page boot, route dispatch (src/routes.js), the home typing test and
// the Foundations lesson flow, and the page's localStorage records
// (fortyfive-course/keys/fluency, per layout). Pure typing logic lives in
// the modules it imports: foundations.js (curriculum), keyboard-layout.js
// (layouts/fingering), test-lab.js (the standalone test lab).
import {
  foundationStages,
  makeFoundationRounds,
  recordFoundationLesson,
  foundationReviews,
  showFoundationResult,
  focusFoundationAction
} from './foundations.js';
import {
  emulateKeyEvent,
  fingerInfoForKey,
  layoutSpec,
  normalizeLayout,
  shiftMapFor
} from './keyboard-layout.js';
import {
  ORIGIN,
  normalizePath,
  routeByPath,
  pathForTestConfig,
  pathForFoundationsLayout,
  pathForPerformanceState,
  renderSeoGuideHtml
} from './routes.js';
import './style.css';
import './readability.css';
import { initTestLab } from './test-lab.js';
import { median } from './util.js';
import './test-lab.css';
const $ = s => document.querySelector(s);
const input = $('#typing-input');
const LAYOUT_STORAGE = '200wpm-foundations-layout';
const EMULATE_STORAGE = '200wpm-emulate-layout';
const defaults = ['e', 'r', 't'];
let foundationLayout = 'qwerty',
  guideLayout = 'qwerty',
  emulateLayout = false;
const bootRoute = routeByPath(window.location.pathname);
if (bootRoute?.state?.track === 'foundations' && bootRoute.state.layout) {
  foundationLayout = normalizeLayout(bootRoute.state.layout);
} else {
  try {
    foundationLayout = normalizeLayout(localStorage.getItem(LAYOUT_STORAGE) || 'qwerty');
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }
}
try {
  emulateLayout = localStorage.getItem(EMULATE_STORAGE) === '1';
} catch {
  /* storage unavailable or corrupt: use the in-memory default for this key */
}
guideLayout = foundationLayout;
let stages = foundationStages(foundationLayout);
const storageSuffix = layout => (layout === 'qwerty' ? '' : '-' + layout);
const courseKey = layout => 'fortyfive-course-v1' + storageSuffix(layout);
const keysStorageKey = layout => 'fortyfive-keys-v2' + storageSuffix(layout);
const fluencyStorageKey = layout => 'fortyfive-fluency-v1' + storageSuffix(layout);
let history = [],
  keyData = {},
  course = { unlocked: 0, completed: [], mastery: {} };
function loadFoundationState(layout) {
  history = [];
  keyData = {};
  course = { unlocked: 0, completed: [], mastery: {} };
  try {
    const h = JSON.parse(localStorage.getItem(fluencyStorageKey(layout)) || '[]');
    if (Array.isArray(h)) history = h;
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }
  try {
    const k = JSON.parse(localStorage.getItem(keysStorageKey(layout)) || '{}');
    if (k && typeof k === 'object') keyData = k;
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }
  try {
    const saved = JSON.parse(localStorage.getItem(courseKey(layout)) || 'null');
    if (saved && Number.isInteger(saved.unlocked) && Array.isArray(saved.completed))
      course = {
        ...saved,
        unlocked: Math.max(0, Math.min(stages.length - 1, saved.unlocked)),
        completed: saved.completed,
        mastery: saved.mastery || {}
      };
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }
  course.mastery ||= {};
  for (const completed of course.completed) {
    course.mastery[completed] ||= {
      cleanRuns: 2,
      coverage: {},
      reviewLevel: 0,
      state: 'review',
      nextReview: Date.now()
    };
  }
}
loadFoundationState(foundationLayout);
let browseLessons = false;
let keyboardGuide = null,
  guideLoading = false,
  lastGuideKey = null,
  activeTrack = null;
let stage = course.unlocked,
  rounds = [],
  round = 0,
  accepted = '',
  completedChars = 0,
  attempts = 0,
  correctAttempts = 0,
  roundStarted = 0,
  elapsed = 0,
  previousKeyTime = 0,
  timer = null,
  waiting = false,
  finished = false,
  sessionKeys = {},
  passed = false;
function fingerFor(key, layout = guideLayout) {
  return fingerInfoForKey(key, layout);
}
function rankedKeys() {
  return Object.entries(keyData)
    .filter(([key, data]) => /^[a-z]$/.test(key) && (data.attempts || 0) >= 3)
    .map(([key, data]) => {
      const times = Array.isArray(data.times) ? data.times : [],
        ms = times.length >= 3 ? Math.round(median(times)) : null,
        errorRate = (data.misses || 0) / data.attempts;
      return { key, ms, errorRate, score: (ms || 0) + errorRate * 900 };
    })
    .sort((a, b) => b.score - a.score);
}
function focusKeys() {
  const selected = rankedKeys()
    .slice(0, 3)
    .map(x => x.key);
  return [...selected, ...defaults.filter(key => !selected.includes(key))].slice(0, 3);
}
function makeRounds() {
  return makeFoundationRounds(
    stage,
    keyData,
    focusKeys(),
    Math.random,
    course.mastery?.[stage]?.coverage || {},
    foundationLayout
  );
}
function buildKeyboard(layout = guideLayout) {
  const spec = layoutSpec(layout);
  const container = $('#keyboard');
  container.replaceChildren();
  const homeSet = new Set(spec.home.slice(0, 10));
  const anchorSet = new Set(spec.anchors);
  for (const row of [spec.num.slice(1), spec.top.slice(0, 10), spec.home, spec.bot, ' ']) {
    const rowEl = document.createElement('div');
    rowEl.className = 'keyboard-row';
    for (const key of row) {
      const el = document.createElement('span');
      el.className =
        'keyboard-key' +
        (homeSet.has(key) ? ' home' : '') +
        (anchorSet.has(key) ? ' anchor' : '') +
        (key === ' ' ? ' space' : '');
      el.dataset.key = key;
      el.textContent = key === ' ' ? 'SPACE' : /[a-z]/.test(key) ? key.toUpperCase() : key;
      rowEl.append(el);
    }
    container.append(rowEl);
  }
}
function syncHomeGuideCopy(layout = foundationLayout) {
  const spec = layoutSpec(layout);
  const [a1, a2] = spec.anchors.map(k => k.toUpperCase());
  const summary = $('#home-summary-keys');
  if (summary) summary.textContent = spec.homeLabel;
  const copy = $('#home-guide-copy');
  if (copy)
    copy.innerHTML = `Feel the little bumps on <strong>${a1}</strong> and <strong>${a2}</strong> with your index fingers. Rest your other fingers on the neighboring keys (${spec.homeLabel}), and your thumbs on the space bar. Return here after every reach.`;
  const map = $('#foundation-home-map');
  if (map) {
    const leftLabels = ['PINKY', 'RING', 'MIDDLE', 'Index'];
    const rightLabels = ['Index', 'MIDDLE', 'RING', 'PINKY'];
    const left = spec.homeFingers
      .slice(0, 4)
      .map(
        (k, i) =>
          `<b${i === 3 ? ' class="anchor"' : ''}>${k.toUpperCase()}<small>${leftLabels[i]}</small></b>`
      )
      .join('');
    const right = spec.homeFingers
      .slice(4, 8)
      .map(
        (k, i) =>
          `<b${i === 0 ? ' class="anchor"' : ''}>${k.toUpperCase()}<small>${rightLabels[i]}</small></b>`
      )
      .join('');
    map.innerHTML = `<div class="hand"><span>LEFT HAND</span><div>${left}</div></div><div class="hand"><span>RIGHT HAND</span><div>${right}</div></div>`;
  }
  const select = $('#foundation-layout');
  if (select && select.value !== layout) select.value = layout;
  document.querySelectorAll('.layout-pills a[data-foundation-layout]').forEach(link => {
    const isCurrent = link.dataset.foundationLayout === layout;
    link.classList.toggle('active', isCurrent);
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const emWrap = $('#foundation-emulate-wrap'),
    emCheck = $('#foundation-emulate');
  if (emWrap) emWrap.hidden = layout === 'qwerty';
  if (emCheck) emCheck.checked = emulateLayout;
  if (activeTrack === 'foundations') {
    $('#track-description').textContent =
      `Learn ${spec.name} finger positions and key reaches through varied lessons. Complete each lesson to unlock the next, then return for scheduled reviews.`;
  }
}
function setGuideLayout(layout) {
  const next = normalizeLayout(layout);
  if (guideLayout === next) return;
  guideLayout = next;
  buildKeyboard(guideLayout);
  keyboardGuide?.setLayout?.(guideLayout);
}
function updateKeyboard() {
  showGuideKey(!waiting && !finished ? rounds[round]?.[accepted.length] : null);
}
function showGuideKey(key) {
  const shiftBases = shiftMapFor(guideLayout);
  const shifted = !!key && (/[A-Z]/.test(key) || key in shiftBases);
  const base = key ? shiftBases[key] || key.toLowerCase() : key;
  const { finger, home, hand } = base
    ? fingerFor(base, guideLayout)
    : { finger: '', home: '', hand: null };
  const shiftHand = shifted && hand ? (hand === 'left' ? 'right' : 'left') : null;
  lastGuideKey = key ? { key: base, shift: shiftHand, rawKey: key } : null;
  keyboardGuide?.setTarget(lastGuideKey);
  document
    .querySelectorAll('.keyboard-key')
    .forEach(el => el.classList.toggle('current', el.dataset.key === base));
  const spec = layoutSpec(guideLayout);
  if (!key) {
    $('#next-key-label').textContent = waiting || finished ? 'ROUND COMPLETE' : 'READY';
    $('#finger-label').textContent = '';
    $('#home-reminder').textContent =
      `FIND THE BUMPS ON ${spec.anchors[0].toUpperCase()} + ${spec.anchors[1].toUpperCase()}`;
    return;
  }
  $('#next-key-label').textContent = `NEXT: ${key === ' ' ? 'SPACE' : key}`;
  $('#finger-label').textContent =
    `${shifted ? `HOLD ${(shiftHand || 'OTHER').toUpperCase()} SHIFT · ` : ''}${key === ' ' ? 'USE EITHER THUMB' : `USE YOUR ${finger.toUpperCase()}`}`;
  $('#home-reminder').textContent = key === ' ' ? 'THUMBS REST ON SPACE' : `RETURN TO ${home}`;
  $('#keyboard').setAttribute(
    'aria-label',
    `Next key ${key === ' ' ? 'space' : key}, ${shifted ? `hold ${shiftHand || 'opposite'} shift and ` : ''}use your ${finger}`
  );
}
function renderCourse() {
  const list = $('#lesson-list');
  list.replaceChildren();
  stages.forEach((item, i) => {
    const button = document.createElement('button');
    button.className = 'course-step' + (i === stage ? ' active' : '');
    button.disabled = !browseLessons && i > course.unlocked;
    button.setAttribute('aria-current', i === stage ? 'step' : 'false');
    const number = document.createElement('span');
    number.className = 'step-num';
    number.textContent = String(i + 1).padStart(2, '0');
    const copy = document.createElement('span'),
      title = document.createElement('strong'),
      keys = document.createElement('small');
    title.textContent = item.name;
    keys.textContent = item.keys;
    copy.append(title, keys);
    const status = document.createElement('span');
    status.className = 'step-status';
    const marker = foundationReviews(course).includes(i)
      ? 'restart'
      : course.completed.includes(i)
        ? 'check'
        : button.disabled
          ? 'lock'
          : null;
    if (marker) {
      status.innerHTML =
        '<svg class="ui-icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#ui-' +
        marker +
        '"/></svg>';
      status.setAttribute('role', 'img');
      status.setAttribute(
        'aria-label',
        marker === 'lock' ? 'Locked' : marker === 'check' ? 'Completed' : 'Review due'
      );
    }
    button.append(number, copy, status);
    button.addEventListener('click', () => {
      stage = i;
      reset(true);
      $('#trainer').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    list.append(button);
  });
  $('#course-count').textContent = `${course.completed.length} / ${stages.length}`;
}
$('#browse-lessons').addEventListener('click', () => {
  browseLessons = !browseLessons;
  $('#browse-lessons').setAttribute('aria-pressed', String(browseLessons));
  $('#browse-lessons').textContent = browseLessons ? 'Show course order' : 'Browse all lessons';
  if (!browseLessons && stage > course.unlocked) {
    stage = course.unlocked;
    reset();
  } else renderCourse();
});
function updateCoach() {
  const item = stages[stage];
  $('#lesson-kicker').textContent = `LESSON ${String(stage + 1).padStart(2, '0')} / ${item.keys}`;
  $('#lesson-title').textContent = item.name;
  $('#lesson-instruction').textContent = item.instruction;
  $('#coach-copy').textContent =
    stage === 7
      ? `${item.coach} This round focuses on ${focusKeys()[round].toUpperCase()}.`
      : item.coach;
  renderCourse();
}
function renderText() {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < rounds[round].length; i++) {
    const span = document.createElement('span');
    span.textContent = rounds[round][i];
    if (i < accepted.length) span.className = 'correct';
    else if (i === accepted.length && !waiting && !finished) span.className = 'cursor';
    fragment.appendChild(span);
  }
  $('#text-display').replaceChildren(fragment);
  updateKeyboard();
}
function currentElapsed() {
  return elapsed + (roundStarted ? (Date.now() - roundStarted) / 1000 : 0);
}
function renderStats() {
  const seconds = currentElapsed(),
    chars = completedChars + accepted.length,
    speed = seconds ? Math.round(chars / 5 / (seconds / 60)) : 0,
    accuracy = attempts ? (correctAttempts / attempts) * 100 : 100,
    wholeSeconds = Math.floor(seconds);
  $('#elapsed-time').textContent =
    `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, '0')}`;
  $('#speed-calculation').textContent =
    `${chars} correct characters ÷ 5 over ${seconds.toFixed(1)} seconds`;
  $('#wpm').innerHTML = `${seconds >= 5 || finished ? speed : '—'} <small>WPM</small>`;
  $('#accuracy').innerHTML = `${accuracy.toFixed(2)}<small>%</small>`;
  $('#round-progress').innerHTML =
    `${Math.round((accepted.length / (rounds[round]?.length || 1)) * 100)}<small>%</small>`;
  return { wpm: speed, accuracy };
}
function renderInsights() {
  const ranked = rankedKeys(),
    chosen = ranked.slice(0, 3);
  $('#key-insights').replaceChildren(
    ...(chosen.length ? chosen : defaults.map(key => ({ key, ms: null }))).map(item => {
      const card = document.createElement('div');
      card.className = 'key-card';
      const letter = document.createElement('strong');
      letter.textContent = item.key;
      const detail = document.createElement('span');
      detail.textContent = item.ms !== null ? `${item.ms} ms` : 'practice';
      card.append(letter, detail);
      return card;
    })
  );
  $('#sample-label').textContent = chosen.length ? 'BASED ON PRACTICE' : 'GETTING STARTED';
  $('#insight-note').textContent = chosen.length
    ? 'Ranked by mistakes and approximate key-to-key timing. Times are medians; pauses over 2 seconds are excluded.'
    : 'E, R and T are starter letters. Your practice will reveal your own focus keys.';
  const best = history.length ? Math.max(...history.map(item => Number(item.wpm) || 0)) : 0;
  $('#best').innerHTML = `${history.length ? best : '—'} <small>WPM</small>`;
  $('#progress-label').textContent = `${best} / 45 WPM`;
  $('#progress-fill').style.width = `${Math.min(100, (best / 45) * 100)}%`;
}
function reset(focus = false) {
  clearInterval(timer);
  timer = null;
  rounds = makeRounds();
  round = 0;
  accepted = '';
  completedChars = 0;
  attempts = 0;
  correctAttempts = 0;
  roundStarted = 0;
  elapsed = 0;
  previousKeyTime = 0;
  waiting = false;
  finished = false;
  passed = false;
  sessionKeys = {};
  input.value = '';
  input.disabled = false;
  $('#result').hidden = true;
  $('#round-number').innerHTML = '01 <i>/ 03</i>';
  $('#typing-hint').innerHTML =
    '<span>⌨</span> TIMER STARTS ON FIRST CORRECT KEY · WPM AFTER 5 SECONDS';
  $('#error-message').textContent = '';
  updateCoach();
  renderText();
  renderStats();
  if (focus) input.focus({ preventScroll: true });
}
function recordKey(key, correct, time) {
  if (key === ' ') return;
  if (/[A-Z]/.test(key)) {
    const shift = (sessionKeys.Shift ||= { attempts: 0, misses: 0, times: [] });
    shift.attempts++;
    if (!correct) shift.misses++;
    key = key.toLowerCase();
  }
  const data = (sessionKeys[key] ||= { attempts: 0, misses: 0, times: [] });
  data.attempts++;
  if (!correct) data.misses++;
  else if (previousKeyTime && time - previousKeyTime > 0 && time - previousKeyTime <= 2000)
    data.times.push(time - previousKeyTime);
}
function roundComplete() {
  elapsed = currentElapsed();
  roundStarted = 0;
  clearInterval(timer);
  timer = null;
  previousKeyTime = 0;
  if (round === rounds.length - 1) {
    finish();
    return;
  }
  waiting = true;
  input.disabled = true;
  renderText();
  renderStats();
  $('#typing-hint').innerHTML = '<span>✳</span> ROUND COMPLETE · PRESS ENTER FOR THE NEXT ROUND';
  $('#error-message').innerHTML =
    '<button class="primary-button" id="next-round">NEXT ROUND ↵</button>';
  $('#next-round').addEventListener('click', nextRound);
  focusFoundationAction($('#next-round'));
}
function nextRound() {
  if (!waiting) return;
  completedChars += accepted.length;
  accepted = '';
  round++;
  waiting = false;
  input.disabled = false;
  input.value = '';
  $('#round-number').innerHTML = `0${round + 1} <i>/ 03</i>`;
  $('#typing-hint').innerHTML = '<span>⌨</span> TIMER RESUMES WITH YOUR FIRST CORRECT KEY';
  $('#error-message').textContent = '';
  updateCoach();
  renderText();
  renderStats();
  input.focus({ preventScroll: true });
}
function finish() {
  finished = true;
  waiting = false;
  input.disabled = true;
  const result = renderStats();
  const assessment = recordFoundationLesson(course, stage, result, sessionKeys, focusKeys());
  passed = assessment.ready;
  for (const [key, data] of Object.entries(sessionKeys)) {
    const saved = (keyData[key] ||= { attempts: 0, misses: 0, times: [] });
    saved.attempts = (saved.attempts || 0) + data.attempts;
    saved.misses = (saved.misses || 0) + data.misses;
    saved.times = [...(saved.times || []), ...data.times].slice(-100);
  }
  if (stage === 8 && assessment.clean) {
    history.push({ ...result, lesson: stages[stage].name, date: new Date().toISOString() });
    history = history.slice(-100);
  }
  try {
    localStorage.setItem(fluencyStorageKey(foundationLayout), JSON.stringify(history));
    localStorage.setItem(keysStorageKey(foundationLayout), JSON.stringify(keyData));
    localStorage.setItem(courseKey(foundationLayout), JSON.stringify(course));
  } catch {
    /* storage unavailable or full: the lesson result is still shown; it just is not persisted */
  }
  renderInsights();
  renderCourse();
  updateKeyboard();
  showFoundationResult(result, assessment, stage, course);
}
function handleTypedText(typedText) {
  if (waiting || finished || !typedText) return;
  const now = Date.now();
  for (let i = 0; i < typedText.length; i++) {
    const expected = rounds[round][accepted.length],
      typed = typedText[i];
    if (!expected) break;
    attempts++;
    const correct = typed === expected;
    recordKey(expected, correct, now);
    if (correct) {
      if (!roundStarted) {
        roundStarted = now;
        timer = setInterval(renderStats, 250);
        $('#typing-hint').innerHTML = '<span>✳</span> TAKE YOUR TIME · USE THE SUGGESTED FINGER';
      }
      correctAttempts++;
      accepted += typed;
      previousKeyTime = now;
      $('#error-message').textContent = '';
      keyboardGuide?.playCorrect?.();
    } else {
      previousKeyTime = 0;
      $('#error-message').textContent = `TRY ${expected === ' ' ? 'SPACE' : expected} AGAIN`;
      keyboardGuide?.flashWrong?.(typed);
      break;
    }
  }
  input.value = accepted;
  renderText();
  renderStats();
  if (accepted.length === rounds[round].length) roundComplete();
}
input.addEventListener('input', () => {
  if (waiting || finished) return;
  const value = input.value;
  if (value.length > accepted.length) {
    handleTypedText(value.slice(accepted.length));
    return;
  }
  if (value.length < accepted.length) {
    accepted = value;
    previousKeyTime = 0;
    $('#error-message').textContent = '';
    renderText();
    renderStats();
  }
});
input.addEventListener('paste', event => event.preventDefault());
input.addEventListener('keydown', event => {
  if (
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Delete'].includes(event.key)
  ) {
    event.preventDefault();
    return;
  }
  if (
    emulateLayout &&
    foundationLayout !== 'qwerty' &&
    !event.isComposing &&
    !waiting &&
    !finished
  ) {
    const mapped = emulateKeyEvent(event, foundationLayout);
    if (mapped) {
      event.preventDefault();
      handleTypedText(mapped);
    }
  }
});
input.addEventListener('click', () =>
  input.setSelectionRange(input.value.length, input.value.length)
);
document.addEventListener('keydown', event => {
  if (
    activeTrack !== 'foundations' ||
    event.target.closest?.('dialog') ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  )
    return;
  if (waiting && event.key === 'Enter' && document.activeElement?.id !== 'next-round') {
    event.preventDefault();
    nextRound();
    return;
  }
  if (event.target === input || waiting || finished) return;
  if (
    event.key.length === 1 &&
    !['BUTTON', 'A', 'SELECT', 'INPUT'].includes(document.activeElement.tagName)
  ) {
    input.focus({ preventScroll: true });
    if (emulateLayout && foundationLayout !== 'qwerty' && !event.isComposing) {
      const mapped = emulateKeyEvent(event, foundationLayout);
      if (mapped) {
        event.preventDefault();
        handleTypedText(mapped);
      }
    }
  }
});
function switchFoundationLayout(nextLayout, { pushUrl = true } = {}) {
  foundationLayout = normalizeLayout(nextLayout);
  try {
    localStorage.setItem(LAYOUT_STORAGE, foundationLayout);
  } catch {
    /* storage unavailable or full: keep running with in-memory state */
  }
  stages = foundationStages(foundationLayout);
  loadFoundationState(foundationLayout);
  stage = course.unlocked;
  setGuideLayout(foundationLayout);
  syncHomeGuideCopy(foundationLayout);
  renderInsights();
  reset(false);
  if (pushUrl && activeTrack === 'foundations')
    syncRouteUrl(pathForFoundationsLayout(foundationLayout));
}
$('#foundation-layout')?.addEventListener('change', event =>
  switchFoundationLayout(event.target.value, { pushUrl: true })
);
$('#foundation-emulate')?.addEventListener('change', event => {
  emulateLayout = Boolean(event.target.checked);
  try {
    localStorage.setItem(EMULATE_STORAGE, emulateLayout ? '1' : '0');
  } catch {
    /* storage unavailable or full: keep running with in-memory state */
  }
});
$('#restart').addEventListener('click', () => reset(true));
$('#next-lesson').addEventListener('click', () => {
  if (passed && stage < course.unlocked) stage++;
  reset(true);
});
$('#clear-progress').addEventListener('click', () => {
  const name = layoutSpec(foundationLayout).name;
  if (
    !window.confirm(
      `Start fresh on ${name}? This clears this browser’s ${name} course progress and personal key insights.`
    )
  )
    return;
  course = { unlocked: 0, completed: [], mastery: {} };
  keyData = {};
  history = [];
  stage = 0;
  try {
    localStorage.removeItem(courseKey(foundationLayout));
    localStorage.removeItem(keysStorageKey(foundationLayout));
    localStorage.removeItem(fluencyStorageKey(foundationLayout));
  } catch {
    /* storage unavailable or full: keep running with in-memory state */
  }
  renderInsights();
  reset(true);
});
buildKeyboard(foundationLayout);
syncHomeGuideCopy(foundationLayout);
renderInsights();
reset();
async function ensureKeyboardGuide() {
  if (keyboardGuide || guideLoading) return;
  guideLoading = true;
  try {
    const { createKeyboardGuide } = await import('./keyboard3d.js');
    keyboardGuide = createKeyboardGuide($('#keyboard-scene'), guideLayout);
    keyboardGuide.setTarget(lastGuideKey);
    keyboardGuide.ready?.catch(error => {
      $('#keyboard-scene').hidden = true;
      $('.keyboard-wrap').classList.remove('has-3d');
      $('#toggle-hands').hidden = true;
      keyboardGuide = null;
      console.warn('3D hands could not load; using the standard keyboard guide.', error);
    });
    $('#keyboard-scene').hidden = false;
    $('.keyboard-wrap').classList.add('has-3d');
    const toggle = $('#toggle-hands');
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      if (!keyboardGuide) return;
      const visible = toggle.getAttribute('aria-pressed') !== 'true';
      keyboardGuide.setHandsVisible(visible);
      toggle.setAttribute('aria-pressed', String(visible));
      toggle.textContent = visible ? 'HIDE HANDS' : 'SHOW HANDS';
    });
  } catch (error) {
    console.warn('3D keyboard unavailable; using the standard keyboard guide.', error);
  }
}
const guideElement = $('.keyboard-wrap'),
  guideAnchor = document.createComment('keyboard guide home');
guideElement.before(guideAnchor);
let performanceTrack, pendingTransition, pendingPerformanceRoute, performanceImport;
function applyRouteMeta(route) {
  if (!route) return;
  document.title = route.title;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', route.description);
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.append(canonical);
  }
  canonical.setAttribute('href', ORIGIN + route.path);
  const labTitle = $('#lab-title');
  if (labTitle && route.state?.track === 'tests') labTitle.textContent = route.h1;
  const labSubtitle = $('#lab-subtitle');
  if (labSubtitle && route.state?.track === 'tests') {
    labSubtitle.textContent = route.subtitle || '';
    labSubtitle.hidden = !route.subtitle;
  }
  const trackTitle = $('#track-title');
  if (trackTitle && route.state?.track === 'foundations') trackTitle.textContent = route.h1;
  const slot = $('#page-seo-guide-slot');
  if (slot) slot.innerHTML = renderSeoGuideHtml(route);
}
function syncRouteUrl(targetPath, { replace = false, keepSearch = false } = {}) {
  const url = new window.URL(window.location.href);
  const nextPath = normalizePath(targetPath);
  if (!keepSearch) {
    url.searchParams.delete('daily');
    url.searchParams.delete('date');
    url.searchParams.delete('test');
  }
  url.pathname = nextPath;
  url.hash = '';
  if (url.href !== window.location.href) {
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
  }
  const route = routeByPath(nextPath);
  if (route) applyRouteMeta(route);
}
async function openPerformance(routeState = null) {
  if (routeState) pendingPerformanceRoute = routeState;
  if (!performanceTrack) {
    const panel = $('#performance-track');
    panel.textContent = 'Loading adaptive practice…';
    try {
      const { initPerformance } = await (performanceImport ??= import('./performance/entry.js'));
      if (activeTrack !== 'advanced') return;
      const boot = pendingPerformanceRoute || {};
      performanceTrack ??= initPerformance($('#performance-track'), {
        onFoundations: () => navigateToPath(pathForFoundationsLayout(foundationLayout)),
        onKey: showGuideKey,
        onLayout: layout => {
          if (activeTrack === 'advanced') setGuideLayout(layout);
        },
        onGuide: (open, slot) => {
          if (open && activeTrack === 'advanced') {
            slot.append(guideElement);
            ensureKeyboardGuide();
          } else guideAnchor.after(guideElement);
        },
        initialExercise: boot.exercise || 'baseline',
        initialLayout: boot.layout || null,
        onRouteChange: state => {
          if (activeTrack === 'advanced') syncRouteUrl(pathForPerformanceState(state));
        }
      });
      pendingPerformanceRoute = null;
    } catch (error) {
      performanceImport = null;
      panel.textContent = 'Adaptive practice could not load. Reopen this tab to retry.';
      console.warn(error);
      return;
    }
  }
  performanceTrack.activate();
  if (pendingPerformanceRoute) {
    performanceTrack.applyRoute(pendingPerformanceRoute);
    pendingPerformanceRoute = null;
  }
  if (pendingTransition) {
    performanceTrack.startTransition(pendingTransition);
    pendingTransition = null;
  }
}
let testLab,
  dailyLoaded = false,
  dailyImport,
  progress,
  progressImport;
async function openProgress() {
  if (progress) {
    progress.refresh();
    return;
  }
  const panel = $('#progress-track');
  panel.textContent = 'Loading progress…';
  try {
    const { mountProgress } = await (progressImport ??= import('./progress-view.js'));
    if (activeTrack === 'progress') progress ??= mountProgress(panel);
  } catch {
    progressImport = null;
    panel.textContent = 'Progress could not load. Reopen this tab to retry.';
  }
}
function resolveLocationRoute() {
  const { pathname, hash, search } = window.location;
  const params = new window.URLSearchParams(search);
  const norm = normalizePath(pathname);
  if (norm === '/foundations/qwerty/') {
    syncRouteUrl('/foundations/', { replace: true });
    return routeByPath('/foundations/');
  }
  if (hash === '#progress') {
    syncRouteUrl('/progress/', { replace: true });
    return routeByPath('/progress/');
  }
  if (hash === '#foundations') {
    syncRouteUrl(pathForFoundationsLayout(foundationLayout), { replace: true });
    return routeByPath(pathForFoundationsLayout(foundationLayout));
  }
  if (hash === '#performance') {
    syncRouteUrl('/performance/', { replace: true });
    return routeByPath('/performance/');
  }
  if (hash === '#daily' || (norm === '/' && !hash && (params.has('daily') || params.has('date')))) {
    syncRouteUrl('/daily/', { replace: true, keepSearch: true });
    return routeByPath('/daily/');
  }
  return routeByPath(norm) || routeByPath('/');
}
function showTrack(track, { daily, advanced, tests }) {
  $('#daily-track').hidden = !daily;
  $('#training-intro').hidden = track !== 'foundations';
  $('#progress-track').hidden = track !== 'progress';
  $('#test-lab').hidden = !tests;
  $('#foundation-track').hidden = track !== 'foundations';
  $('#performance-track').hidden = !advanced;
  for (const [id, selected] of [
    ['track-daily', daily],
    ['track-tests', tests],
    ['track-performance', advanced],
    ['track-foundations', track === 'foundations'],
    ['track-progress', track === 'progress']
  ]) {
    const tab = $('#' + id);
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-pressed', String(selected));
    if (selected) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function renderTrackHeader(track, target, advanced) {
  if (advanced || track === 'foundations') {
    $('#track-eyebrow').textContent = advanced ? 'PERFORMANCE' : 'FOUNDATIONS';
    $('#track-title').textContent =
      target.h1 || (advanced ? 'Adaptive practice' : 'Touch typing lessons');
    const layoutName = layoutSpec(foundationLayout).name;
    $('#track-description').textContent = advanced
      ? 'Recommendations use regular-text accuracy, transition timing, and sustained pace. Targeted drills include an initial check and a retest.'
      : `Learn ${layoutName} finger positions and key reaches through varied lessons. Complete each lesson to unlock the next, then return for scheduled reviews.`;
  }
}

function applyRoute(route) {
  const target = route || routeByPath('/');
  const track = target?.state?.track || 'tests';
  const sameTrack = activeTrack === track;
  const previous = activeTrack;
  activeTrack = track;
  const daily = track === 'daily',
    advanced = track === 'advanced',
    tests = track === 'tests';
  showTrack(track, { daily, advanced, tests });
  if (
    track === 'foundations' &&
    target.state?.layout &&
    normalizeLayout(target.state.layout) !== foundationLayout
  ) {
    switchFoundationLayout(target.state.layout, { pushUrl: false });
  }
  renderTrackHeader(track, target, advanced);
  if (!sameTrack && previous && window.scrollY > 0) window.scrollTo(0, 0);
  if (!sameTrack && previous === 'advanced') {
    performanceTrack?.deactivate();
    pendingTransition = null;
  }
  if (!sameTrack && previous === 'foundations') reset();
  if (advanced) openPerformance(target.state);
  if (track === 'progress') openProgress();
  if (!advanced) guideAnchor.after(guideElement);
  if (track === 'foundations') {
    setGuideLayout(foundationLayout);
    syncHomeGuideCopy(foundationLayout);
    updateKeyboard();
    ensureKeyboardGuide();
  }
  if (tests) {
    if (!testLab) {
      testLab = initTestLab($('#test-lab'), {
        initialConfig: target.state?.lab || null,
        onPractice: pattern => {
          pendingTransition = pattern;
          navigateToPath('/performance/transitions/');
        },
        onConfigChange: cfg => {
          if (activeTrack === 'tests')
            syncRouteUrl(pathForTestConfig(cfg, window.location.pathname));
        }
      });
    } else if (target.state?.lab) {
      testLab.applyRouteConfig(target.state.lab);
    }
    testLab.activate();
  } else testLab?.deactivate();
  if (daily) {
    if (dailyLoaded) document.dispatchEvent(new window.Event('daily:open'));
    else
      dailyImport ??= import('./daily.js')
        .then(() => {
          dailyLoaded = true;
          if (activeTrack === 'daily') document.dispatchEvent(new window.Event('daily:open'));
        })
        .catch(() => {
          dailyImport = null;
          $('#daily-hint').textContent = 'Daily Test could not load. Reopen this tab to retry.';
        });
  }
  if (!sameTrack && previous === 'daily') document.dispatchEvent(new window.Event('daily:close'));
  applyRouteMeta(target);
}
function navigateToPath(pathname, { search = '', replace = false } = {}) {
  const target = routeByPath(pathname) || routeByPath('/');
  const url = new window.URL(window.location.href);
  url.pathname = target.path;
  url.search = search;
  url.hash = '';
  if (url.href !== window.location.href) {
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
  }
  applyRoute(target);
}
document.addEventListener('click', event => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const link = event.target.closest?.('a[href]');
  if (!link || link.target || link.hasAttribute('download')) return;
  let url;
  try {
    url = new window.URL(link.href, window.location.href);
  } catch {
    return;
  }
  if (url.origin !== window.location.origin) return;
  const target = routeByPath(url.pathname);
  if (target?.app !== 'practice') return;
  event.preventDefault();
  navigateToPath(target.path, { search: url.search });
});
window.addEventListener('popstate', () => applyRoute(resolveLocationRoute()));
window.addEventListener('hashchange', () => applyRoute(resolveLocationRoute()));
applyRoute(resolveLocationRoute());
