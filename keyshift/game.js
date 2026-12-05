// game.js — Type Rivals race orchestration (the KeyShift entry point).
//
// Owns race state, input handling, HUD/stage rendering and the tour/arcade
// flows for the kart game. Pure race logic lives in the sibling modules:
// engine.js (courses and runs), competition.js (rivals, ghosts, challenge
// links), racecraft.js (divisions and sectors), tour.js (the rival
// ladder), format.js (display strings) and storage.js (saved records).
// This file is the shell that wires them to the page.
import { mountPreferences, setPreferences, soundPreference } from '../src/prompt-preferences.js';
import {
  buildRivalsShare,
  copyCardImage,
  downloadCardImage,
  renderShareCard,
  shareAccomplishment,
  shareActionLabel
} from '../src/share-card.js';
import { ORIGIN, routeByPath, pathForRivalsMode, renderSeoGuideHtml } from '../src/routes.js';
import {
  modes,
  makeCourse,
  makeRun,
  enter,
  erase,
  accepted,
  metrics,
  weakest,
  mergeProfile,
  hasPair,
  circuits
} from './engine.js';
import { raceScene } from './scene.js';
import {
  rivalsFor,
  rivalProgress,
  ghostProgress,
  saveSample,
  buildGhost,
  decodeChallenge,
  encodeChallenge,
  METERS_PER_CHARACTER,
  raceGap,
  raceVerdict
} from './competition.js';
import { errorMessage, formatClock, resolveRaceAssetPath } from './format.js';
import { load, save } from './storage.js';

import {
  PIT_SECONDS,
  rivals,
  fallbackRadio,
  frontier,
  legacyTourState,
  readTour,
  duelFor,
  duelProgress,
  recordDuel,
  radioCue,
  pitFocus
} from './tour.js';
import { previousUnlock } from './tour.js';
import {
  divisions,
  placementSeconds,
  placementWords,
  placementEntry,
  planSectors,
  referenceTime,
  reviewSectors,
  dailyPaces,
  heatDay,
  heatWords
} from './racecraft.js';

const $ = id => document.getElementById(id);
const capture = $('capture'),
  modal = $('debrief'),
  stage = raceScene($('race'));
const tabs = [...document.querySelectorAll('[data-mode]')];
const cells = [...$('boost-meter').children];
const radarLanes = $('radar-lanes');
const timeBar = $('time-track').firstElementChild;
const baseSeed = { sprint: 23477, endurance: 76531, precision: 58412, drill: 40523 };
let profile = load('pairs', {}),
  records = load('records', {}),
  sound = soundPreference(load('sound', true)),
  audio;
let practice;
try {
  practice = JSON.parse(localStorage.getItem('fortyfive-performance-v1'));
} catch {
  /* the performance record is optional cross-app context: race setup proceeds without it */
}
const activePractice = practice?.activeProfile ?? 'default';
const baseline = (Array.isArray(practice?.history) ? practice.history : [])
  .filter(
    item =>
      item.exercise === 'baseline' &&
      item.accuracy >= 98 &&
      Number.isFinite(item.netWpm) &&
      (item.profileId ?? 'default') === activePractice
  )
  .at(-1);
const tourKey = 'rival-ladder-' + activePractice;
let tour = readTour(load(tourKey, null)),
  tourStep = null,
  pitTarget = 'th',
  nextRival = null;
const placementKey = tourKey + '-placement';
const oldPlacement = load(placementKey, 0);
const legacyPlacement = [3, 6, 9].includes(oldPlacement) ? oldPlacement : 0;
let entry = legacyPlacement ? divisions[legacyPlacement / 3].pace : oldPlacement;
if (!rivals.some(rival => rival.pace === entry)) entry = 0;
if (entry !== oldPlacement) save(placementKey, entry);
let legacy = load(tourKey + '-legacy', null);
if (!legacy) {
  legacy = legacyTourState(tour, legacyPlacement);
  save(tourKey + '-legacy', legacy);
}
const expansionKey = tourKey + '-expanded-start';
let expandedStart = load(expansionKey, null);
if (expandedStart === null) {
  expandedStart = previousUnlock(tour);
  const previousPaint = divisions.findLastIndex((_, index) =>
    rivals.filter(r => r.course < 33 && r.division === index).every(r => tour[r.id]?.wins)
  );
  legacy = { ...legacy, paint: Math.max(legacy.paint, previousPaint) };
  save(tourKey + '-legacy', legacy);
  save(expansionKey, expandedStart);
}
const unlockedRival = () => frontier(tour, Math.max(entry, expandedStart), legacy.course);
let round = unlockedRival(),
  review = null,
  coach = false,
  sectorMemo = null;
let sectors = [],
  sectorTimes = [],
  sectorProfiles = [],
  referenceSplits = [],
  splitRadio = null;
let tourGhost = null,
  day = heatDay(),
  heatPace = Number(load('heat-pace', 60));
if (!dailyPaces.includes(heatPace)) heatPace = 60;
const divisionPaint = ['coast-blue', 'vineyard-green', 'marina-violet', 'cup-silver'];
const divisionComplete = index =>
  rivals.filter(rival => rival.division === index).every(rival => tour[rival.id]?.wins);
const earnedPaint = () =>
  divisionPaint[
    Math.max(
      legacy.paint,
      divisions.findLastIndex((_, index) => divisionComplete(index))
    )
  ];
let currentPaint = earnedPaint();
const showSectors = () => ['duel', 'challenge', 'heat'].includes(tourStep);
const speaks = () =>
  tourStep === 'duel' || tourStep === 'pit' || tourStep === 'sector' || tourStep === 'fresh';
const opponent = () => rivals[round];
let radioSent,
  radioShown = 0,
  radioLeader = 0,
  radioChange = null;
const timeLimit = () =>
  tourStep === 'pit'
    ? PIT_SECONDS
    : tourStep === 'placement'
      ? placementSeconds
      : modes[mode].seconds;
const runPace = () =>
  tourStep === 'heat'
    ? heatPace
    : tourStep === 'sector'
      ? null
      : tourStep === 'placement' || tourStep === 'fresh'
        ? null
        : tourStep
          ? opponent().pace
          : pace;
const todayCircuit = Math.floor(Date.now() / 86400000) % circuits.length;
let shared = decodeChallenge(location.hash),
  course = shared?.course ?? todayCircuit;
let mode = 'race',
  state = 'ready',
  run,
  targets = [],
  pace = load('pace', null);
let musicEnabled = load('music', false) === true,
  musicTrack;
function updateMusic() {
  $('music').setAttribute('aria-pressed', String(musicEnabled));
  $('music').textContent = musicEnabled ? 'Music on' : 'Music off';
  if (!musicEnabled || state !== 'racing' || document.hidden) {
    musicTrack?.pause();
    return;
  }
  if (!musicTrack) {
    musicTrack = new Audio('/keyshift/assets/overtake.mp3');
    musicTrack.loop = true;
    musicTrack.volume = 0.56;
  }
  if (musicTrack.paused)
    musicTrack.play().catch(() => {
      /* audio start is best-effort: a rejected play promise is ignored */
    });
}
let distanceChars = 0,
  field = [],
  chosenReplay = null,
  raceSamples = [],
  finishedReplay = null,
  lastShare = null,
  modalOpenedAt = 0;
let starts = 0,
  banked = 0,
  sampled = 0,
  splitChars = 0,
  nextHud = 0,
  previousFrame = 0,
  animation = 0,
  boostEnd = 0,
  meters = 0,
  velocity = 0;
const rowByWord = [];
let rows = [],
  renderedRow = -1,
  spans = [],
  drawnWord = -1;
const measuring = document.createElement('canvas').getContext('2d');
const validPaces = [...$('pace').options].map(o => Number(o.value));
if (!validPaces.includes(pace))
  pace = baseline
    ? validPaces.reduce((best, value) =>
        Math.abs(value - baseline.netWpm) < Math.abs(best - baseline.netWpm) ? value : best
      )
    : 40;
$('pace').value = String(pace);
function raceClock(now) {
  return state === 'racing' ? banked + (now - starts) / 1000 : banked;
}
function chooseTargets() {
  const candidates = weakest(profile, 12)
    .map(x => x.pair)
    .filter(hasPair)
    .slice(0, 3);
  const contexts = practice?.measurementVersion === 3 ? (practice.patterns ?? {}) : {};
  const inherited = {};
  for (const [context, patterns] of Object.entries(contexts)) {
    if (
      activePractice === 'default'
        ? !context.includes('@') && !context.startsWith('default:')
        : !context.startsWith(activePractice + ':')
    )
      continue;
    for (const [pair, item] of Object.entries(patterns)) {
      if (!/^[a-z]{2}$/.test(pair) || !Number.isFinite(item.attempts) || item.attempts < 5)
        continue;
      const samples = (Array.isArray(item.samples) ? item.samples : []).filter(
        ms => Number.isFinite(ms) && ms >= 25 && ms <= 1500
      );
      inherited[pair] = {
        n: item.attempts,
        e: item.errors,
        t: samples.length,
        m: samples.reduce((sum, ms) => sum + ms, 0)
      };
    }
  }
  for (const pair of [...weakest(inherited, 12).map(x => x.pair), 'th', 'er', 'ou'])
    if (candidates.length < 3 && !candidates.includes(pair) && hasPair(pair)) candidates.push(pair);
  return candidates;
}
function recordKey() {
  return mode === 'race'
    ? 'race-' + course
    : mode === 'drill'
      ? mode + '-' + targets.join('-')
      : mode;
}
function record() {
  return tourStep ? null : (records[recordKey()] ?? null);
}
function setStatus(message) {
  $('scene-status').lastChild.textContent = ' ' + message;
}
function resolveRaceAsset(path) {
  return resolveRaceAssetPath(path, location.pathname);
}
function applyRivalsMeta(route) {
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
  const slot = $('page-seo-guide-slot');
  if (slot) slot.innerHTML = renderSeoGuideHtml(route);
}
function syncRivalsRoute(kind, { replace = false, keepHash = false } = {}) {
  const targetPath = pathForRivalsMode(kind);
  const route = routeByPath(targetPath);
  if (location.pathname.startsWith('/rivals')) {
    const url = new URL(location.href);
    url.pathname = targetPath;
    if (!keepHash) url.hash = '';
    if (url.href !== location.href) {
      if (replace) history.replaceState(null, '', url);
      else history.pushState(null, '', url);
    }
  }
  if (route) applyRivalsMeta(route);
}
function enterTour(step = 'duel', focus = false, index = round, { pushUrl = true } = {}) {
  if (index !== round) {
    review = null;
    coach = false;
    sectorMemo = null;
  }
  round = index;
  tourStep = step;
  if (step === 'duel') save('game', 'tour');
  if (location.hash.startsWith('#practice='))
    history.replaceState(null, '', location.pathname + location.search);
  if (step !== 'challenge' && step !== 'heat' && location.hash.startsWith('#duel='))
    history.replaceState(null, '', location.pathname + location.search);
  if (step !== 'heat' && location.hash.startsWith('#heat'))
    history.replaceState(null, '', location.pathname + location.search);
  if (pushUrl && step !== 'challenge')
    syncRivalsRoute(step === 'heat' ? 'heat' : 'tour', {
      replace: false,
      keepHash: step === 'heat' && location.hash.startsWith('#heat=')
    });
  else applyRivalsMeta(routeByPath(pathForRivalsMode(step === 'heat' ? 'heat' : 'tour')));
  const next = step === 'pit' ? 'drill' : step === 'placement' ? 'sprint' : 'race';
  selectMode(next, focus, false);
}
function enterArcade(focus = false, { pushUrl = true } = {}) {
  tourStep = null;
  if (/^#(?:duel=|heat)/.test(location.hash))
    history.replaceState(null, '', location.pathname + location.search);
  save('game', 'quick');
  if (pushUrl) syncRivalsRoute('quick');
  else applyRivalsMeta(routeByPath('/rivals/quick-race/'));
  selectMode('race', focus, false);
}
function say(key, seconds = 0, custom) {
  const line = custom ?? opponent().lines[key] ?? fallbackRadio[key];
  $('radio-line').textContent = line;
  $('radio').dataset.silent = 'false';
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('radio-line').animate(
      [
        { opacity: 0.22, transform: 'translateY(3px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      180
    );
  }
  $('radio').dataset.speaking = 'true';
  radioShown = seconds;
  radioSent.add(key);
}
function updateRadio(seconds, rows) {
  if (!tourStep) return;
  const panel = $('radio');
  if (tourStep === 'duel') {
    const you = rows.find(entry => entry.id === 'you'),
      rival = rows.find(entry => entry.id === opponent().id);
    const gap = (you.progress - rival.progress) * distanceChars * METERS_PER_CHARACTER;
    if (Math.abs(gap) > 10) {
      const leader = Math.sign(gap);
      if (leader !== radioLeader) {
        if (leader < 0) radioChange = 'ahead';
        else radioChange = radioLeader < 0 ? 'passed' : null;
        radioLeader = leader;
      }
    }
    if (splitRadio && seconds - radioShown >= 2.9) {
      say('split' + splitRadio.index, seconds, splitRadio.line);
      splitRadio = null;
      return;
    }
    const key = radioCue({
      seconds,
      since: seconds - radioShown,
      player: you.progress,
      rival: rival.progress,
      gap,
      leader: radioChange,
      streak: run.boosts > 0,
      blocked: !!run.error,
      sent: radioSent
    });
    if (key) {
      if (key === radioChange) radioChange = null;
      say(key, seconds);
      return;
    }
  }
  if (seconds - radioShown > 4.1) panel.dataset.silent = 'true';
}
function syncTour(busy) {
  const touring = !!tourStep,
    heat = tourStep === 'heat',
    trial = tourStep === 'placement',
    challenge = tourStep === 'challenge';
  document.body.dataset.tour = tourStep ?? 'off';
  for (const id of ['tour-route', 'tour-brief', 'tour-scorecard']) $(id).hidden = !touring;
  $('radio').hidden = !speaks();
  $('quick-modes').hidden = touring;
  $('pace-select').hidden = touring;
  for (const id of ['tour-tab', 'arcade-tab', 'heat-tab']) {
    const el = $(id);
    el.setAttribute('aria-disabled', String(busy));
  }
  const isTour = touring && !heat && !challenge,
    isQuick = !touring;
  $('tour-tab').setAttribute('aria-pressed', String(isTour));
  $('arcade-tab').setAttribute('aria-pressed', String(isQuick));
  $('heat-tab').setAttribute('aria-pressed', String(heat));
  for (const [id, current] of [
    ['tour-tab', isTour],
    ['arcade-tab', isQuick],
    ['heat-tab', heat]
  ]) {
    const el = $(id);
    if (current) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  }
  $('placement').hidden =
    tourStep !== 'duel' || !tour.rook?.wins || entry === rivals.at(-1).pace || state === 'finished';
  $('placement').disabled = busy;
  if (!touring) return;
  const rival = opponent(),
    progress = tour[rival.id],
    furthest = unlockedRival();
  const picker = $('rival-picker');
  picker.hidden = heat || trial || challenge;
  $('heat-pace').hidden = $('heat-label').hidden = !heat;
  $('heat-pace').value = String(heatPace);
  $('heat-pace').disabled = busy;
  $('tour-route-state').textContent = heat
    ? day
    : trial
      ? 'PLACEMENT'
      : challenge
        ? 'GHOST CHALLENGE'
        : 'DUEL ' + (round + 1) + ' / ' + rivals.length;
  if (!busy && !picker.hidden) {
    picker.replaceChildren(
      ...divisions.map((division, group) => {
        const options = document.createElement('optgroup');
        options.label = division.name;
        rivals.forEach((item, index) => {
          if (item.division !== group) return;
          const option = document.createElement('option');
          option.value = String(index);
          option.textContent =
            item.name +
            ' · ' +
            item.pace +
            ' WPM' +
            (index > furthest ? ' (locked)' : tour[item.id]?.wins ? ' ✓' : '');
          option.disabled = index > furthest;
          options.append(option);
        });
        return options;
      })
    );
  }
  picker.value = String(round);
  picker.disabled = busy;
  $('tour-objective').textContent =
    {
      pit: 'Pit drill · 15s',
      sector: 'Retry ' + (review?.sector.name ?? 'sector'),
      fresh: 'Fresh practice',
      placement: 'Placement trial · 30s',
      heat: 'Daily Heat',
      challenge: 'Race a friend’s ghost'
    }[tourStep] ?? 'You vs. ' + rival.name;
  $('tour-tip').textContent =
    {
      pit: 'Build a clean rhythm on ' + pitTarget.toUpperCase() + '.',
      sector: 'Beat your previous split.',
      fresh: 'Use ' + pitTarget.toUpperCase() + ' on a different passage.',
      placement: 'Finish at 97% accuracy to place near your pace.',
      heat: 'Same passage for everyone today.',
      challenge: 'Same passage. Beat their time.'
    }[tourStep] ?? rival.skill;
  $('radio-name').textContent = $('rival-reply-name').textContent = rival.name.toUpperCase();
  $('radio-portrait').src = $('rival-reply-portrait').src = resolveRaceAsset(rival.portrait);
  const best = load('heat-best-' + day, null);
  $('tour-score-label').textContent =
    {
      heat: 'DAILY HEAT',
      challenge: 'FRIEND CHALLENGE',
      placement: 'PLACEMENT TRIAL',
      sector: 'SECTOR RETRY',
      pit: 'PIT DRILL',
      fresh: 'FRESH PRACTICE'
    }[tourStep] ?? 'TYPE RIVALS';
  $('tour-medal').textContent = heat
    ? best
      ? 'Best ' + best.toFixed(2) + 's'
      : 'Daily time trial'
    : trial
      ? 'Placement thresholds'
      : challenge
        ? 'Friend’s time'
        : progress?.clean
          ? 'Gold · Clean win'
          : progress?.wins
            ? rival.name + ' defeated'
            : 'Finish first to advance';
  $('tour-best').textContent = heat
    ? 'Choose a pace ghost and race the clock.'
    : trial
      ? 'Find your starting rival at 97% accuracy'
      : challenge
        ? tourGhost.time.toFixed(2) + 's to beat'
        : progress?.bestTime
          ? 'Best ' +
            progress.bestTime.toFixed(2) +
            's · ' +
            progress.attempts +
            (progress.attempts === 1 ? ' duel' : ' duels')
          : 'Win at 97% accuracy for gold.';
}
function syncMenus() {
  const busy = state === 'racing' || state === 'paused';
  document.body.dataset.state = state;
  syncTour(busy);
  $('new-course').hidden = !!tourStep || mode !== 'race';
  $('new-course').disabled = busy;
  $('restart').hidden = state === 'finished';
  $('finished-actions').hidden = state !== 'finished';
  $('type-area').hidden = state === 'finished';
  $('exit-race').hidden = !busy;
  syncInputFocus();
  document.body.dataset.mode = mode;
  $('race-radar').hidden = mode !== 'race';
  $('circuit-name').textContent = (
    tourStep === 'heat'
      ? 'Daily Heat'
      : tourStep
        ? divisions[opponent().division].name
        : mode === 'race'
          ? circuits[course].name
          : 'Sunbreak Circuit'
  ).toUpperCase();
  tabs.forEach(tab => {
    tab.disabled = busy;
    tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
  });
  $('pace').disabled = busy;
  $('pause').hidden = !busy;
  $('pause').textContent = state === 'paused' ? 'Resume' : 'Pause';
  $('mode-description').textContent = tourStep
    ? ''
    : modes[mode].info +
      (mode === 'race' && shared
        ? ' A friend’s ghost is on the grid.'
        : mode === 'drill'
          ? ' Focus ' + targets.map(x => x.toUpperCase()).join(' · ') + '.'
          : '');
}
function makeRows() {
  const display = $('prompt'),
    font = getComputedStyle(display);
  measuring.font = font.fontSize + ' ' + font.fontFamily;
  const available = Math.max(80, display.clientWidth - 28);
  const result = [];
  let current = { words: [], start: 0 };
  let used = 0;
  for (const [i, word] of run.course.entries()) {
    const width = measuring.measureText(word + ' ').width;
    if (current.words.length && used + width > available) {
      result.push(current);
      current = { words: [], start: i };
      used = 0;
    }
    current.words.push(word);
    rowByWord[i] = result.length;
    used += width;
  }
  if (current.words.length) result.push(current);
  rows = result;
  renderedRow = -1;
  paintPrompt();
}
function paintPrompt() {
  const i = run.index,
    rowIndex = rowByWord[i] ?? rows.length - 1,
    row = rows[rowIndex];
  if (!row) return;
  if (renderedRow !== rowIndex) {
    const line = document.createElement('div'),
      preview = document.createElement('div');
    line.className = 'prompt-line';
    preview.className = 'prompt-line preview';
    preview.textContent = rows[rowIndex + 1]?.words.join(' ') ?? '';
    spans = row.words.map(word =>
      Array.from(word + ' ', char => {
        const span = document.createElement('span');
        span.className = 'ch';
        span.textContent = char;
        line.append(span);
        return span;
      })
    );
    $('prompt').replaceChildren(line, preview);
    renderedRow = rowIndex;
    drawnWord = -1;
  }
  const offset = i - row.start;
  if (drawnWord !== i) {
    for (let w = 0; w < spans.length; w++)
      for (const ch of spans[w]) ch.className = w < offset ? 'ch ok' : 'ch';
    $('accessible-text').textContent =
      'Current word ' +
      (run.course[i] ?? '') +
      '. Next ' +
      run.course.slice(i + 1, i + 4).join(', ') +
      '.';
    drawnWord = i;
  }
  const word = run.course[i] ?? '';
  const error = run.error;
  const caret = error?.index ?? Math.min(run.typed.length, word.length);
  for (const [n, ch] of (spans[offset] ?? []).entries()) {
    const typed = run.typed[n];
    ch.className =
      'ch' +
      (typed === word[n] && typed !== undefined ? ' ok' : '') +
      (n === caret ? ' cursor' : '') +
      (n === error?.index ? ' error' : '');
  }
  $('console').classList.toggle('blocked', !!error && state === 'racing');
  $('erase-word').hidden = !error || state !== 'racing';
  if (state === 'racing')
    $('instruction').textContent = error ? errorMessage(error) : 'Type the highlighted text';
}
function prepareSectors() {
  sectors = showSectors() ? planSectors(run.course) : [];
  sectorTimes = [];
  sectorProfiles = sectors.map(() => ({}));
  splitRadio = null;
  run.sectorProfile = sectorProfiles[0];
  const referee = field[0];
  const progress = referee
    ? time => duelProgress(time, referee)
    : time => ghostProgress(chosenReplay, time);
  referenceSplits = sectors.map(sector =>
    referenceTime(sector.end / distanceChars, (referee ?? chosenReplay).time, progress)
  );
  const board = $('sector-board');
  board.hidden = !sectors.length;
  board.replaceChildren(
    ...sectors.map((sector, index) => {
      const cell = document.createElement('div'),
        name = document.createElement('span'),
        value = document.createElement('b');
      cell.style.setProperty('--sector', sector.color);
      cell.dataset.active = String(index === 0);
      name.textContent = sector.name;
      value.textContent = '—';
      cell.append(name, value);
      return cell;
    })
  );
}
function markSplit(elapsed) {
  const index = sectorTimes.length,
    sector = sectors[index];
  if (!sector || accepted(run) < sector.end) return;
  sectorTimes.push(elapsed);
  run.sectorProfile = sectorProfiles[index + 1];
  const board = $('sector-board'),
    cell = board.children[index];
  const gap = referenceSplits[index] - elapsed;
  const delta = Math.abs(gap);
  cell.dataset.active = 'false';
  cell.dataset.gain = String(gap >= 0);
  cell.lastElementChild.textContent =
    delta < 0.005 ? 'Even' : delta.toFixed(2) + 's ' + (gap > 0 ? 'ahead' : 'back');
  cell.lastElementChild.title = elapsed.toFixed(2) + ' seconds elapsed';
  if (board.children[index + 1]) board.children[index + 1].dataset.active = 'true';
  const previous = tour[opponent().id]?.lastSplits?.[index];
  if (tourStep === 'duel' && index < sectors.length - 1) {
    const improved = previous - elapsed;
    const message =
      improved > 0.15
        ? 'You reached ' +
          sector.name +
          ' ' +
          improved.toFixed(1) +
          ' seconds quicker than last time.'
        : delta < 0.005
          ? sector.name + '. We’re level.'
          : sector.name +
            '. ' +
            (gap > 0 ? 'You’re up ' : 'I’m up ') +
            delta.toFixed(1) +
            ' seconds.';
    splitRadio = { index, line: message };
  }
}
function wordsForMode() {
  if (tourStep === 'challenge' && !tourGhost.edition) return opponent().legacyWords;
  if (tourStep === 'duel' || tourStep === 'challenge') return opponent().words;
  if (tourStep === 'heat') return heatWords(day);
  if (tourStep === 'placement') return placementWords;
  if (tourStep === 'sector') return review.sector.words;
  if (tourStep === 'fresh')
    return makeCourse('drill', Date.now(), [pitTarget]).slice(0, review.sector.words.length);
  return makeCourse(
    mode,
    mode === 'race' ? course : baseSeed[mode],
    tourStep === 'pit' ? [pitTarget] : targets
  );
}
function selectMode(next, focus = false, refreshTargets = true) {
  if (modal.open) modal.close();
  cancelAnimationFrame(animation);
  mode = next;
  state = 'ready';
  updateMusic();
  if (next === 'drill' && !tourStep && (refreshTargets || !targets.length))
    targets = chooseTargets();
  run = makeRun(wordsForMode(), mode === 'race');
  distanceChars = run.course.join(' ').length;
  field =
    tourStep === 'duel'
      ? [duelFor(opponent(), distanceChars)]
      : tourStep === 'sector'
        ? [{ id: 'ghost', name: 'Your split', color: '#9ae4e9', time: review.duration, burst: 0 }]
        : tourStep === 'heat'
          ? [
              {
                id: 'ghost',
                name: 'Pace ghost',
                color: '#9ae4e9',
                time: (distanceChars * 12) / heatPace,
                burst: 0
              }
            ]
          : tourStep
            ? []
            : rivalsFor(pace, distanceChars);
  chosenReplay =
    tourStep === 'challenge'
      ? tourGhost
      : tourStep
        ? null
        : mode === 'race'
          ? (shared ?? record()?.replay ?? null)
          : record();
  prepareSectors();
  radioSent = new Set();
  radioLeader = 0;
  radioChange = null;
  nextRival = null;
  $('radio').dataset.silent = 'true';
  $('radio').dataset.speaking = 'false';
  if (speaks()) {
    const last = tour[opponent().id];
    const remembered =
      last?.lastSector != null && last.lastSplits?.length
        ? planSectors(opponent().words)[last.lastSector]?.name
        : null;
    const line =
      tourStep === 'duel' && remembered && (last.lastWon === false || !last.wins)
        ? 'Last time we lost touch at ' + remembered + '. See if you can close the gap there.'
        : undefined;
    say(tourStep === 'duel' ? (last?.attempts ? 'rematch' : 'duel') : 'pit', 0, line);
  }
  raceSamples = [[0, 0]];
  finishedReplay = null;
  $('share-link').hidden = true;
  $('share').textContent = 'Copy ghost challenge';
  starts =
    banked =
    sampled =
    splitChars =
    nextHud =
    previousFrame =
    boostEnd =
    meters =
    velocity =
      0;
  capture.value = '';
  capture.disabled = false;
  syncMenus();
  makeRows();
  render(0);
  $('instruction').textContent =
    tourStep === 'pit' ? 'Start typing to begin the 15-second drill' : 'Start typing to race';
  setStatus(tourStep === 'pit' ? 'PIT LANE' : 'READY ON THE GRID');
  updateStage(standings(0), 0, performance.now(), { immediate: true });
  if (focus) focusTyping();
}
function syncInputFocus() {
  const active = document.activeElement === capture && state !== 'paused' && state !== 'finished';
  $('race-input-active').hidden = !active;
  $('focus').hidden = active || state === 'finished';
  $('focus').textContent = state === 'paused' ? 'Resume typing' : 'Click or tap to type';
}
function focusTyping() {
  if (state === 'paused') {
    resume();
    return;
  }
  if (state === 'finished') {
    continueRace();
    return;
  }
  capture.focus({ preventScroll: true });
  capture.setSelectionRange(capture.value.length, capture.value.length);
}
function setSound() {
  $('sound').setAttribute('aria-pressed', String(sound));
  $('sound').textContent = sound ? 'Effects on' : 'Effects off';
}
function tone(frequency, gain = 0.08, duration = 0.1, delay = 0) {
  if (!sound) return;
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended')
      audio.resume().catch(() => {
        /* audio start is best-effort: a rejected resume promise is ignored */
      });
    const t = audio.currentTime + delay,
      o = audio.createOscillator(),
      g = audio.createGain();
    o.type = 'triangle';
    o.frequency.value = frequency;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.connect(g);
    g.connect(audio.destination);
    o.start(t);
    o.stop(t + duration + 0.01);
  } catch {
    /* audio is decorative: a failed tone must never interrupt typing */
  }
}
const feedbackNotes = {
  error: [
    [265, 0.052, 0.085],
    [170, 0.042, 0.11, 0.064]
  ],
  correction: [[470, 0.034, 0.068]],
  delete: [[320, 0.024, 0.055]],
  word: [
    [350, 0.032, 0.05],
    [285, 0.023, 0.07, 0.048]
  ],
  restart: [
    [392, 0.044, 0.09],
    [587, 0.046, 0.13, 0.085]
  ]
};
function playFeedback(kind) {
  if (!sound) return;
  for (const note of feedbackNotes[kind]) tone(...note);
}

function start(now) {
  state = 'racing';
  starts = now;
  previousFrame = now;
  syncMenus();
  updateMusic();
  $('instruction').textContent = 'Type the highlighted text';
  setStatus(tourStep === 'pit' ? 'PIT DRILL IN PROGRESS' : 'RACE IN PROGRESS');
  if (tourStep === 'duel') say('launch');
  animation = requestAnimationFrame(frame);
}
function type(char) {
  if (state === 'paused' || state === 'finished' || !char || !/^[\x20-\x7e]$/.test(char)) return;
  const now = performance.now();
  if (state === 'ready') start(now);
  const elapsed = raceClock(now);
  if (elapsed >= timeLimit()) {
    finish();
    return;
  }
  const result = enter(run, char, now);
  if (mode === 'race') {
    saveSample(raceSamples, elapsed, accepted(run) / distanceChars);
    markSplit(elapsed);
  }
  if (result?.finished) {
    finish(elapsed, true);
    return;
  }
  if (result?.boost) {
    boostEnd = elapsed + 1.7;
    tone(426, 0.065, 0.17);
    tone(642, 0.06, 0.21, 0.085);
  } else if (result?.word) {
    tone(236, 0.035, 0.065);
  }
  if (result?.newError) {
    playFeedback('error');
    $('announcer').textContent = errorMessage(run.error);
  }
  capture.value = run.typed;
  capture.setSelectionRange(capture.value.length, capture.value.length);
  paintPrompt();
}
function backspace(all = false) {
  if (state !== 'racing') return;
  const hadError = !!run.error;
  const action = erase(run, all);
  capture.value = run.typed;
  if (!action) return;
  playFeedback(action);
  if (hadError) $('announcer').textContent = 'Mistake cleared. Continue typing.';
  paintPrompt();
}
function pause(focusLost = false) {
  if (state !== 'racing') return;
  banked = Math.min(timeLimit(), raceClock(performance.now()));
  state = 'paused';
  updateMusic();
  cancelAnimationFrame(animation);
  run.lastKeyAt = null;
  capture.blur();
  syncMenus();
  render(banked);
  $('instruction').textContent = focusLost
    ? 'Typing paused. Click the passage or Resume typing.'
    : 'Paused. Press Escape or Resume.';
  setStatus('RACE PAUSED');
}
function resume() {
  if (state !== 'paused') return;
  state = 'racing';
  starts = previousFrame = performance.now();
  updateMusic();
  syncMenus();
  focusTyping();
  paintPrompt();
  setStatus('RACE IN PROGRESS');
  animation = requestAnimationFrame(frame);
}
function ghostAt(seconds) {
  const ghost = chosenReplay;
  if (!ghost?.positions?.length) return null;
  const i = Math.min(Math.floor(seconds), ghost.positions.length - 1);
  const a = ghost.positions[i],
    b = ghost.positions[i + 1] ?? a;
  return a + (b - a) * (seconds - i);
}
function standings(seconds, complete = false) {
  if (mode !== 'race') return [];
  const fraction = Math.min(1, accepted(run) / distanceChars);
  const entries = field.map((r, i) => ({
    ...r,
    lane: tourStep ? 0.78 : [-2, 1, 2][i],
    progress: tourStep ? duelProgress(seconds, r) : rivalProgress(r, seconds)
  }));
  if (chosenReplay)
    entries.push({
      id: 'ghost',
      name: shared || tourStep === 'challenge' ? 'Friend ghost' : 'PB ghost',
      color: '#9ae4e9',
      replay: true,
      lane: tourStep ? 0.78 : -1,
      time: chosenReplay.time,
      progress: ghostProgress(chosenReplay, seconds)
    });
  entries.push({
    id: 'you',
    name: 'You',
    color: '#ffcb81',
    time: complete ? seconds : Infinity,
    progress: fraction
  });
  entries.sort(
    (a, b) =>
      b.progress - a.progress || a.time - b.time || Number(b.id === 'you') - Number(a.id === 'you')
  );
  return entries;
}
function paintRadar(rows) {
  if (mode !== 'race') return;
  const player = rows.find(entry => entry.id === 'you');
  const courseMeters = distanceChars * METERS_PER_CHARACTER;
  const rank = rows.indexOf(player) + 1;
  $('radar-place').textContent =
    state === 'ready' ? rows.length + ' racers' : 'P' + rank + ' / ' + rows.length;
  // Fixed lanes let the eye follow the same opponent even when positions change.
  const lanes = [
    player,
    ...field.map(rival => rows.find(entry => entry.id === rival.id)),
    ...rows.filter(entry => entry.replay)
  ];
  while (radarLanes.children.length < lanes.length) {
    const row = document.createElement('li');
    for (const className of ['radar-name', 'radar-track', 'radar-gap']) {
      const inner = document.createElement('span');
      inner.className = className;
      if (className === 'radar-track') {
        inner.append(document.createElement('i'));
        inner.setAttribute('aria-hidden', 'true');
      }
      row.append(inner);
    }
    radarLanes.append(row);
  }
  while (radarLanes.children.length > lanes.length) radarLanes.lastChild.remove();
  lanes.forEach((entry, i) => {
    const row = radarLanes.children[i];
    const [name, track, gap] = row.children;
    row.dataset.racer = entry.id;
    row.style.setProperty('--racer', entry.color);
    name.textContent = entry.name;
    track.style.setProperty('--position', entry.progress * 100 + '%');
    track.style.setProperty('--player', player.progress * 100 + '%');
    gap.textContent =
      entry === player
        ? Math.floor(player.progress * 100) + '%'
        : raceGap(entry.progress, player.progress, courseMeters);
    gap.title = entry === player ? 'Your course progress' : 'Distance relative to you';
  });
}
function updateStage(rows, seconds, now, { active = false, immediate = false } = {}) {
  const courseMeters = distanceChars * METERS_PER_CHARACTER;
  const race = mode === 'race';
  const player = rows.find(entry => entry.id === 'you');
  const ghost = race ? null : ghostAt(seconds);
  const ghosts = race
    ? rows
        .filter(entry => entry !== player)
        .map(entry => ({ ...entry, meters: entry.progress * courseMeters }))
    : ghost === null
      ? []
      : [{ meters: ghost, lane: -1.6, name: 'PB ghost', color: '#9ae4e9', replay: true }];
  stage.update(
    {
      meters,
      playerMeters: race ? player.progress * courseMeters : meters,
      boost: active && seconds < boostEnd,
      ghosts,
      velocity,
      active,
      course: tourStep ? opponent().course : course,
      tour: !!tourStep,
      duel: !!tourStep && rows.length > 1,
      finish: race ? courseMeters : null,
      division: tourStep && tourStep !== 'heat' ? opponent().division : 0,
      paint: currentPaint,
      checkpoints: sectors
        .slice(0, -1)
        .map(sector => ({ ...sector, meters: sector.end * METERS_PER_CHARACTER }))
    },
    now,
    immediate
  );
}
function render(seconds, rows = standings(seconds)) {
  const m = metrics(run, seconds),
    runner = record(),
    started = state !== 'ready',
    target = runPace();
  $('wpm').textContent = seconds >= 2 ? m.wpm : '—';
  $('accuracy').textContent = run.attempts ? m.accuracy + '%' : '—';
  $('time-label').textContent = mode === 'race' ? 'ELAPSED' : 'TIME LEFT';
  $('time').textContent =
    mode === 'race' ? formatClock(seconds) : Math.max(0, Math.ceil(timeLimit() - seconds));
  const bar = mode === 'race' ? Math.min(1, m.chars / distanceChars) : 1 - seconds / timeLimit();
  timeBar.style.transform = 'scaleX(' + bar + ')';
  paintRadar(rows);
  $('record').textContent = tourStep
    ? {
        duel: 'HEAD TO HEAD',
        pit: 'PIT LANE',
        sector: 'SECTOR PRACTICE',
        fresh: 'PRACTICE',
        heat: 'DAILY HEAT',
        placement: 'PLACEMENT',
        challenge: 'GHOST CHALLENGE'
      }[tourStep]
    : runner
      ? 'PB ' + runner.wpm + ' WPM'
      : 'PB —';
  $('pace-label').textContent =
    {
      pit: 'FOCUS: ' + pitTarget.toUpperCase(),
      sector: 'PREVIOUS SPLIT',
      fresh: 'FOCUS: ' + pitTarget.toUpperCase(),
      placement: 'PLACEMENT TRIAL',
      heat: heatPace + ' WPM GHOST',
      challenge: 'FRIEND GHOST'
    }[tourStep] ??
    (tourStep
      ? opponent().name.toUpperCase() + ' ' + target + ' WPM'
      : 'TARGET ' + target + ' WPM');
  const gap = m.chars - (seconds * target) / 12;
  const showGap =
    !!target && (!tourStep || tourStep === 'duel' || tourStep === 'heat') && seconds >= 3;
  $('pace-gap').hidden = !showGap;
  $('pace-gap').textContent = showGap ? (gap >= 0 ? '+' : '') + Math.round(gap) + ' CHARS' : '';
  $('speed').textContent = Math.round(velocity * 3.6);
  $('distance').textContent =
    meters >= 1000 ? (meters / 1000).toFixed(2) + ' KM' : Math.floor(meters) + ' M';
  const boost = state === 'racing' && seconds < boostEnd;
  const charge = boost ? 4 : run.chain % 4;
  $('boost-meter').setAttribute('aria-valuenow', charge);
  cells.forEach((cell, i) => cell.classList.toggle('on', i < charge));
  $('boost-label').textContent = boost
    ? 'BOOST ACTIVE'
    : 4 - charge + ' CLEAN ' + (charge === 3 ? 'WORD' : 'WORDS') + ' TO BOOST';
  const ghost = ghostAt(seconds);
  const targetTime = field[0]?.time ?? chosenReplay?.time;
  const tourHint = targetTime
    ? 'Target ' + targetTime.toFixed(1) + 's'
    : tourStep === 'placement'
      ? '97% accuracy to place'
      : pitTarget.toUpperCase() + ' practice';
  $('ghost-summary').textContent = tourStep
    ? tourHint
    : mode === 'race'
      ? chosenReplay
        ? (shared ? 'Friend' : 'PB') + ' ghost · ' + chosenReplay.time.toFixed(2) + 's'
        : 'Finish at 95% accuracy to set a ghost'
      : runner
        ? started && ghost !== null
          ? (meters >= ghost ? '+' : '') + Math.round(meters - ghost) + ' M VS PB GHOST'
          : 'PB ghost ready · ' + runner.wpm + ' WPM'
        : 'Finish at 95% accuracy to set a ghost';
}
function frame(now) {
  if (state !== 'racing') return;
  const seconds = Math.min(timeLimit(), raceClock(now));
  const dt = Math.max(0, Math.min(0.1, (now - previousFrame) / 1000));
  previousFrame = now;
  const boost = seconds < boostEnd;
  const target = Math.min(
    95,
    Math.max(0, (accepted(run) * METERS_PER_CHARACTER - meters) * 2.4) + (boost ? 18 : 0)
  );
  velocity += (target - velocity) * Math.min(1, dt * 7);
  meters += velocity * dt;
  if (Math.floor(seconds) > sampled) {
    const snapshot = metrics(run, seconds);
    while (sampled < Math.floor(seconds)) {
      run.positions.push(meters);
      sampled++;
      if (sampled % 3 === 0) {
        run.splits.push((snapshot.chars - splitChars) * 4);
        splitChars = snapshot.chars;
      }
    }
  }
  const rows = standings(seconds);
  if (now - nextHud > 115) {
    render(seconds, rows);
    updateRadio(seconds, rows);
    nextHud = now;
  }
  updateStage(rows, seconds, now, { active: true });
  if (seconds >= timeLimit()) {
    finish();
    return;
  }
  animation = requestAnimationFrame(frame);
}
function makeChart(series) {
  const svg = 'http://www.w3.org/2000/svg';
  const graph = document.createElementNS(svg, 'svg');
  graph.setAttribute('viewBox', '0 0 420 90');
  graph.setAttribute('role', 'img');
  graph.setAttribute('aria-label', 'Three-second WPM readings: ' + series.join(', '));
  const target = runPace() ?? 0,
    maximum = Math.max(1, target, ...series) * 1.12,
    y = value => 80 - (value / maximum) * 69;
  const line = document.createElementNS(svg, 'line');
  line.setAttribute('x1', 8);
  line.setAttribute('x2', 412);
  line.setAttribute('y1', y(target));
  line.setAttribute('y2', y(target));
  line.setAttribute('stroke', '#d5986c');
  line.setAttribute('stroke-dasharray', '4 4');
  const path = document.createElementNS(svg, 'polyline');
  path.setAttribute(
    'points',
    series
      .map((value, i) => 8 + (i * 404) / Math.max(1, series.length - 1) + ',' + y(value))
      .join(' ')
  );
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#9ae4e9');
  path.setAttribute('stroke-width', '2.5');
  path.setAttribute('stroke-linejoin', 'round');
  if (target) graph.append(line);
  graph.append(path);
  $('pace-chart').replaceChildren(graph);
}
function finish(seconds = timeLimit(), complete = false) {
  if (state !== 'racing') return;
  cancelAnimationFrame(animation);
  const fixed = mode === 'race';
  state = 'finished';
  banked = seconds;
  updateMusic();
  capture.blur();
  capture.disabled = true;
  const m = metrics(run, banked),
    old = record();
  const eligible =
    !tourStep &&
    run.attempts > 0 &&
    run.keysCorrect / run.attempts >= 0.95 &&
    m.chars >= 20 &&
    (!fixed || complete);
  if (fixed && eligible) finishedReplay = buildGhost(course, banked, raceSamples);
  if (complete && m.accuracy >= 95 && (tourStep === 'duel' || tourStep === 'challenge'))
    finishedReplay = buildGhost(opponent().course, banked, raceSamples);
  const pb =
    eligible &&
    (fixed
      ? !!finishedReplay && (!old || banked < old.time)
      : !old || m.chars > old.chars || (m.chars === old.chars && m.accuracy > old.accuracy));
  if (pb) {
    records = {
      ...records,
      [recordKey()]: fixed
        ? { ...m, time: banked, replay: finishedReplay }
        : { ...m, positions: [...run.positions, meters] }
    };
    if (Object.keys(records).length > 32) delete records[Object.keys(records)[0]];
    save('records', records);
  }
  profile = mergeProfile(profile, run.profile);
  save('pairs', profile);
  if (fixed && complete) meters = distanceChars * METERS_PER_CHARACTER;
  velocity = 0;
  const results = standings(banked, complete);
  const place = results.findIndex(x => x.id === 'you') + 1;
  presentResults({ m, fixed, complete, pb, eligible, results, place });
  lastShare = {
    kind: tourStep || 'race',
    rivalName: '',
    rivalPace: 0,
    circuitName: fixed ? circuits[course].name : modes[mode].title,
    divisionName: '',
    wpm: m.wpm,
    accuracy: m.accuracy,
    seconds: fixed || tourStep ? banked : 0,
    won: fixed && complete && place === 1,
    gold: false,
    divisionCleared: false,
    champion: false,
    isPB: pb,
    hasGhost: !!finishedReplay,
    day
  };
  presentShare({ m, complete, results });
  if (!modal.open) {
    modalOpenedAt = performance.now();
    modal.showModal();
    $('again').focus();
  }
  tone(361, 0.065, 0.34);
  tone(545, 0.06, 0.39, 0.11);
}
function shareUrlForRun() {
  const url = new URL(location.origin + location.pathname);
  if (tourStep === 'heat') url.hash = 'heat=' + day;
  else if (finishedReplay)
    url.hash = encodeChallenge(
      {
        ...finishedReplay,
        edition: tourStep === 'challenge' ? tourGhost.edition : tourStep ? 2 : undefined
      },
      tourStep ? 'duel' : 'ghost'
    );
  return url.href;
}
function currentSharePayload() {
  const url = shareUrlForRun();
  const info = buildRivalsShare({ ...lastShare, url });
  return { ...info, url };
}
function buildRivalsCardBlob(payload) {
  const metricsRow = [lastShare.wpm + ' WPM', lastShare.accuracy + '% accuracy'];
  if (lastShare.seconds > 0) metricsRow.push(lastShare.seconds.toFixed(2) + 's');
  return renderShareCard({
    theme: 'rivals',
    brand: 'TYPE RIVALS',
    badge: payload.badge,
    context: payload.subtitle,
    headline: payload.headline,
    wpm: lastShare.wpm,
    metrics: metricsRow,
    footer: '200wpm.com/rivals' + (lastShare.hasGhost ? '  ·  Race my ghost' : '')
  });
}
function syncShareBar(complete) {
  const shareable =
    !!lastShare &&
    (lastShare.hasGhost ||
      tourStep === 'heat' ||
      (complete && !['pit', 'sector', 'fresh'].includes(tourStep)) ||
      lastShare.isPB);
  $('share-bar').hidden = !shareable;
  $('share-status').textContent = '';
  $('share-link').hidden = true;
  if (!shareable) return;
  const highlight = !!(
    lastShare.champion ||
    lastShare.won ||
    lastShare.divisionCleared ||
    lastShare.isPB
  );
  $('share-card-copy').dataset.highlight = highlight ? 'true' : 'false';
  $('share-card-copy').textContent = highlight ? 'Copy trophy card' : 'Copy card';
  $('share-post').textContent = shareActionLabel();
  $('share').hidden = false;
  if (tourStep === 'heat') $('share').textContent = 'Share this heat';
  else if (tourStep === 'challenge' && finishedReplay) $('share').textContent = 'Send a rematch';
  else if (finishedReplay) $('share').textContent = 'Race my time';
  else $('share').textContent = 'Copy result';
}
function teachFromSplits() {
  review = reviewSectors(sectors, sectorTimes, referenceSplits, sectorProfiles);
  const focus = review?.evidence ?? pitFocus(review ? sectorProfiles[review.index] : run.profile);
  pitTarget = focus.pair;
  $('drill-result').textContent = 'Pit drill · ' + pitTarget.toUpperCase();
  $('weak-pairs').textContent = review?.evidence
    ? 'You slipped on ' +
      pitTarget.toUpperCase() +
      ' ' +
      focus.errors +
      ' times in this sector. Try a 15-second pit drill.'
    : 'Warm up with 15 seconds of ' + pitTarget.toUpperCase() + ' practice.';
  if (!review) return;
  const { sector, duration, loss } = review;
  const detail = $('sector-detail');
  detail.hidden = false;
  detail.textContent =
    sector.name +
    ' · ' +
    duration.toFixed(2) +
    's. ' +
    (loss > 0.005
      ? 'You gave up ' + loss.toFixed(2) + 's in this sector.'
      : 'This was your closest sector.');
  $('sector-retry').textContent = 'Retry ' + sector.name;
  $('sector-retry').hidden = false;
}
function presentResults({ m, fixed, complete, pb, eligible, results, place }) {
  updateStage(results, banked, performance.now(), { immediate: true });
  setStatus(fixed && !complete ? 'TIME EXPIRED' : 'RUN COMPLETE');
  syncMenus();
  render(banked, results);
  $('instruction').textContent = fixed && !complete ? 'Course time expired' : 'Run complete';
  $('result-tag').textContent = fixed
    ? circuits[course].name.toUpperCase()
    : modes[mode].title.toUpperCase() + ' DEBRIEF';
  $('result-title').textContent = fixed
    ? complete
      ? place === 1
        ? 'Race won'
        : 'Finished ' + ['', '1st', '2nd', '3rd', '4th', '5th'][place]
      : 'Time expired'
    : pb
      ? 'Personal best'
      : m.wpm >= pace
        ? 'Target pace reached'
        : 'Run complete';
  $('result-copy').textContent = pb
    ? 'New personal best. Your ghost is ready for the next run.'
    : eligible
      ? 'Race the same course and build a cleaner streak.'
      : fixed
        ? 'Finish the dispatch at 95% accuracy to save and share a ghost.'
        : 'Ghosts require 95% accuracy and at least 20 correct characters.';
  $('result-metrics').replaceChildren();
  for (const [label, value] of [
    ['NET WPM', m.wpm],
    ['ACCURACY', m.accuracy + '%'],
    fixed ? ['TIME', banked.toFixed(2) + 's'] : ['BEST STREAK', run.bestChain + ' words']
  ]) {
    const box = document.createElement('div'),
      caption = document.createElement('span'),
      result = document.createElement('strong');
    caption.textContent = label;
    result.textContent = value;
    box.append(caption, result);
    $('result-metrics').append(box);
  }
  const finalPartial = banked - sampled + (sampled % 3);
  const chart =
    finalPartial > 0.08
      ? [...run.splits, Math.round(((m.chars - splitChars) * 12) / finalPartial)]
      : run.splits;
  makeChart(chart);
  const pairs = weakest(run.profile);
  $('weak-pairs').textContent = pairs.length
    ? 'Pairs to work on · ' +
      pairs
        .map(
          x =>
            x.pair.toUpperCase() +
            (x.errors ? ' (' + x.errors + ' slips)' : x.ms ? ' (' + x.ms + ' ms)' : '')
        )
        .join(' · ')
    : 'Type more repeated letter pairs to get a useful drill.';
  $('finish-order').hidden = !fixed || !complete;
  if (fixed && complete)
    $('finish-order').textContent = results
      .slice()
      .sort((a, b) => a.time - b.time)
      .map(
        (x, i) =>
          i +
          1 +
          '. ' +
          x.name +
          ' ' +
          (x.progress >= 1
            ? x.time.toFixed(2) + 's'
            : '(' + Math.floor(x.progress * 100) + '% at your finish)')
      )
      .join('  ·  ');
}

function presentShare({ m, complete, results }) {
  $('share').hidden = !finishedReplay && tourStep !== 'heat' && !complete;
  if (!finishedReplay && tourStep !== 'heat') $('share').textContent = 'Copy result';
  $('rival-reply').hidden = !speaks();
  for (const id of ['sector-detail', 'sector-retry', 'fresh-practice']) $(id).hidden = true;
  $('tour-replay').hidden = true;
  $('again').textContent = 'Race again';
  $('drill-result').textContent = 'Drill weak keys';
  $('drill-result').hidden = false;
  if (tourStep)
    tourResult(
      m,
      complete,
      results.find(entry => entry.id !== 'you')
    );
  syncShareBar(complete);
  $('finished-score').textContent =
    $('result-title').textContent + ' · ' + m.wpm + ' WPM · ' + m.accuracy + '%';
  $('race-next').textContent = $('again').textContent;
  $('race-retry').hidden =
    !tourStep ||
    tourStep === 'heat' ||
    tourStep === 'challenge' ||
    (tourStep === 'duel' && nextRival == null);
}

function tourResult(metrics, complete, reference) {
  const rival = opponent(),
    prior = tour[rival.id];
  let reply = 'pit',
    line;
  $('radio').dataset.silent = 'true';
  $('finish-order').hidden = true;
  $('drill-result').hidden = tourStep !== 'duel';
  $('again').textContent = 'Rematch ' + rival.name;
  if (tourStep === 'duel') {
    ({ reply, line } = duelResult(metrics, complete, reference, rival, prior));
  } else if (tourStep === 'pit') {
    pitResult(rival);
  } else if (tourStep === 'sector' || tourStep === 'fresh') {
    sectorResult(metrics, complete, reference);
  } else if (tourStep === 'placement') {
    placementResult(metrics);
  } else if (tourStep === 'heat') {
    heatResult(complete, reference);
  } else {
    challengeResult(complete, reference, rival);
  }
  $('rival-reply-line').textContent = line ?? rival.lines[reply] ?? fallbackRadio[reply];
  syncTour(false);
}

function duelResult(metrics, complete, reference, rival, prior) {
  let line;
  const rivalTime = field[0].time;
  const result = recordDuel(prior, {
    complete,
    seconds: banked,
    accuracy: metrics.accuracy,
    rivalTime
  });
  const firstWin = result.won && !prior?.wins,
    nextWasLocked = round === unlockedRival();
  teachFromSplits();
  const reply = result.won
    ? firstWin && prior?.attempts && round < rivals.length - 1
      ? 'comeback'
      : 'cleared'
    : 'loss';
  if (result.won && coach)
    line = 'You practiced that sector, didn’t you? That was a different race.';
  if (!result.won && review?.loss > 0.005)
    line = 'We lost touch at ' + review.sector.name + '. Work on that split and come back.';
  const division = opponent().division,
    alreadyCleared = divisionComplete(division);
  tour = {
    ...tour,
    [rival.id]: {
      ...result.progress,
      lastSplits: complete ? sectorTimes : (prior?.lastSplits ?? []),
      lastSector: review?.index ?? null,
      lastWon: result.won
    }
  };
  const clearedNow = !alreadyCleared && divisionComplete(division);
  if (clearedNow) currentPaint = earnedPaint();
  save(tourKey, tour);
  coach = false;
  sectorMemo = null;
  const last = round === rivals.length - 1,
    tourWon = result.won && last;
  const goldWin = result.won && metrics.accuracy >= 97;
  lastShare = {
    ...lastShare,
    kind: 'duel',
    rivalName: rival.name,
    rivalPace: rival.pace,
    divisionName: divisions[division]?.name ?? '',
    won: result.won,
    gold: goldWin,
    divisionCleared: clearedNow,
    champion: tourWon,
    hasGhost: !!finishedReplay
  };
  $('result-tag').textContent = 'TYPE RIVALS / DUEL ' + (round + 1);
  $('result-title').textContent = tourWon
    ? 'Type Rivals champion'
    : result.won
      ? rival.name + ' defeated'
      : complete
        ? rival.name + ' takes the win'
        : 'Duel time expired';
  $('result-copy').textContent = complete
    ? raceVerdict(rival.name, banked, reference)
    : 'Finish the passage to post a duel time.';
  if (goldWin) $('result-copy').textContent += ' Gold earned for a clean win.';
  if (clearedNow) $('result-copy').textContent += ' Division paint earned.';
  if (firstWin && nextWasLocked && !last)
    $('result-copy').textContent += ' ' + rivals[round + 1].name + ' is unlocked.';
  if (finishedReplay) $('share').textContent = 'Race my time';
  if (result.won && !last) {
    nextRival = round + 1;
    $('again').textContent = 'Race ' + rivals[nextRival].name;
    $('tour-replay').textContent = 'Rematch ' + rival.name;
    $('tour-replay').hidden = false;
  }
  return { reply, line };
}

function pitResult(rival) {
  coach = true;
  $('result-tag').textContent = 'TYPE RIVALS / PIT DRILL';
  $('result-title').textContent = 'Back to the grid';
  $('result-copy').textContent = 'You practiced ' + pitTarget.toUpperCase() + ' for 15 seconds.';
  $('weak-pairs').textContent = review
    ? 'Try the same sector again against your previous time.'
    : rival.name + ' is waiting at the same pace.';
  if (review) {
    $('sector-retry').textContent = 'Retry ' + review.sector.name;
    $('sector-retry').hidden = false;
  }
}

function sectorResult(metrics, complete, reference) {
  const repeat = tourStep === 'sector';
  $('result-tag').textContent = repeat ? review.sector.name.toUpperCase() : 'FRESH PRACTICE';
  $('result-title').textContent = repeat
    ? complete && banked < review.duration
      ? 'New sector best'
      : 'Sector retry'
    : 'Fresh passage complete';
  $('result-copy').textContent = repeat
    ? complete
      ? raceVerdict('your previous split', banked, reference)
      : 'Finish the sector to post a time.'
    : complete
      ? metrics.wpm +
        ' WPM on fresh words' +
        (sectorMemo ? ' · ' + sectorMemo + ' WPM on your sector retry.' : '.')
      : 'Finish the passage to compare your pace.';
  $('weak-pairs').textContent = repeat
    ? 'Try fresh words with the same key pair before the full rematch.'
    : 'Take that rhythm back to the full rematch.';
  if (repeat && complete) {
    sectorMemo = metrics.wpm;
    $('fresh-practice').hidden = false;
    coach = true;
  }
}

function placementResult(metrics) {
  const attained = placementEntry(metrics, rivals);
  const didAdvance = attained > rivals[unlockedRival()].pace;
  if (didAdvance) {
    entry = attained;
    save(placementKey, entry);
  }
  nextRival = unlockedRival();
  const unlockedDivision = didAdvance ? divisions[rivals[nextRival].division].name : '';
  lastShare = {
    ...lastShare,
    kind: 'placement',
    divisionName: unlockedDivision,
    divisionCleared: false,
    won: didAdvance
  };
  $('result-tag').textContent = 'TYPE RIVALS / PLACEMENT';
  $('result-title').textContent = didAdvance
    ? rivals[nextRival].name + ' unlocked'
    : 'Placement complete';
  $('result-copy').textContent = didAdvance
    ? 'Your placement opens a race against ' +
      rivals[nextRival].name +
      '. Earlier rivals are still available.'
    : 'Your next rival is ' +
      rivals[nextRival].name +
      '. Earlier rivals are available for practice.';
  $('weak-pairs').textContent = 'Placement needs at least 97% accuracy.';
  $('again').textContent = 'Race ' + rivals[nextRival].name;
}

function heatResult(complete, reference) {
  const best = load('heat-best-' + day, null);
  const isNewHeatBest = complete && (!best || banked < best);
  if (isNewHeatBest) save('heat-best-' + day, banked);
  lastShare = { ...lastShare, kind: 'heat', isPB: isNewHeatBest, day };
  $('result-tag').textContent = 'DAILY HEAT / ' + day;
  $('result-title').textContent = isNewHeatBest ? 'Daily best' : 'Daily Heat complete';
  $('result-copy').textContent = complete
    ? raceVerdict('the pace ghost', banked, reference)
    : 'Finish the passage to post a daily time.';
  $('weak-pairs').textContent = 'Change the pace ghost and race the same passage again.';
  $('again').textContent = 'Race the heat again';
  $('share').hidden = false;
  $('share').textContent = 'Share this heat';
}

function challengeResult(complete, reference, rival) {
  const beatGhost = complete && banked < tourGhost.time;
  lastShare = {
    ...lastShare,
    kind: 'challenge',
    rivalName: rival.name,
    rivalPace: rival.pace,
    won: beatGhost,
    hasGhost: !!finishedReplay
  };
  $('result-tag').textContent = 'FRIEND GHOST';
  $('result-title').textContent = beatGhost ? 'Ghost beaten' : 'Challenge complete';
  $('result-copy').textContent = complete
    ? raceVerdict('your friend’s ghost', banked, reference)
    : 'Finish the passage to post a time.';
  $('weak-pairs').textContent = 'Send your ghost back so your friend can race the new time.';
  $('again').textContent = 'Retry challenge';
  if (finishedReplay) $('share').textContent = 'Send a rematch';
}

capture.addEventListener('beforeinput', event => {
  if (!event.cancelable || event.isComposing) return;
  if (event.inputType?.startsWith('delete')) {
    event.preventDefault();
    backspace(
      event.inputType === 'deleteWordBackward' || event.inputType === 'deleteSoftLineBackward'
    );
  } else if (event.inputType === 'insertText' && event.data) {
    event.preventDefault();
    if (event.data.length === 1) type(event.data);
  }
});
capture.addEventListener('input', event => {
  if (event.isComposing) return;
  const value = capture.value;
  if (event.inputType?.startsWith('delete'))
    backspace(
      event.inputType === 'deleteWordBackward' || event.inputType === 'deleteSoftLineBackward'
    );
  else if (event.inputType === 'insertText' && event.data?.length === 1) type(event.data);
  else if (value.length === run.typed.length + 1 && value.startsWith(run.typed)) type(value.at(-1));
  capture.value = run.typed;
});
for (const name of ['paste', 'drop']) capture.addEventListener(name, e => e.preventDefault());
capture.addEventListener('focus', syncInputFocus);
capture.addEventListener('blur', event => {
  const control = event.relatedTarget?.id;
  if (
    state === 'racing' &&
    !['pause', 'exit-race', 'restart', 'music', 'sound', 'erase-word'].includes(control)
  )
    pause(true);
  else syncInputFocus();
});
capture.addEventListener('click', () => {
  if (state === 'paused') {
    resume();
    return;
  }
  capture.setSelectionRange(capture.value.length, capture.value.length);
});
document.addEventListener('keydown', event => {
  if (event.isComposing || event.target.closest?.('.prompt-preferences')) return;
  if (event.key === 'Escape' && (state === 'racing' || state === 'paused')) {
    event.preventDefault();
    state === 'racing' ? pause() : resume();
    return;
  }
  if (modal.open) return;
  if (
    event.key === 'Backspace' &&
    state === 'racing' &&
    (event.target === capture || event.target === document.body)
  ) {
    event.preventDefault();
    backspace(event.ctrlKey || event.metaKey || event.altKey);
    if (document.activeElement !== capture) focusTyping();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (
    event.key === 'Enter' &&
    !['BUTTON', 'A', 'SELECT'].includes(document.activeElement.tagName)
  ) {
    event.preventDefault();
    focusTyping();
    return;
  }
  if (
    event.target === capture &&
    ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Delete'].includes(event.key)
  ) {
    event.preventDefault();
    return;
  }
  if (
    event.target !== capture &&
    /^[\x20-\x7e]$/.test(event.key) &&
    !['BUTTON', 'A', 'SELECT', 'INPUT'].includes(document.activeElement.tagName) &&
    (state === 'ready' || state === 'racing')
  ) {
    event.preventDefault();
    focusTyping();
    type(event.key);
  }
});
$('focus').addEventListener('click', focusTyping);
$('exit-race').addEventListener('click', () => {
  if (state !== 'racing' && state !== 'paused') return;
  selectMode(mode, false, false);
  setStatus('RACE EXITED');
  $('instruction').textContent = 'Race exited. Choose a mode or start again.';
  $('announcer').textContent = 'Race exited.';
  $(tourStep === 'heat' ? 'heat-tab' : tourStep ? 'tour-tab' : 'arcade-tab').focus({
    preventScroll: true
  });
});
$('restart').addEventListener('click', () => {
  playFeedback('restart');
  selectMode(mode, true, false);
});
$('erase-word').addEventListener('click', () => {
  backspace(true);
  focusTyping();
});
$('new-course').addEventListener('click', () => {
  if (state === 'racing' || state === 'paused') return;
  shared = null;
  course = (course + 1) % circuits.length;
  if (location.hash.startsWith('#ghost='))
    history.replaceState(null, '', location.pathname + location.search);
  selectMode('race', true, false);
});
modal.addEventListener('keydown', event => {
  if (performance.now() - modalOpenedAt < 450 && (event.key === ' ' || event.key === 'Enter'))
    event.preventDefault();
});
$('share').addEventListener('click', async () => {
  if (!lastShare) return;
  const payload = currentSharePayload();
  const field = $('challenge-url');
  field.value = payload.url;
  $('share-link').hidden = false;
  try {
    await navigator.clipboard.writeText(payload.text);
    $('share-status').textContent = 'Challenge text & link copied.';
  } catch {
    field.focus();
    field.select();
    $('share-status').textContent = 'Copy the challenge link below.';
  }
});
$('share-card-copy').addEventListener('click', async () => {
  if (!lastShare) return;
  const payload = currentSharePayload();
  const filename = 'type-rivals-' + day + '.png';
  const blob = await buildRivalsCardBlob(payload);
  const outcome = await copyCardImage(blob, filename);
  $('share-status').textContent =
    outcome === 'copied'
      ? 'Trophy card copied — paste into Discord, X, or chat.'
      : outcome === 'downloaded'
        ? 'Trophy card saved as PNG.'
        : 'Could not generate card.';
});
$('share-card-save').addEventListener('click', async () => {
  if (!lastShare) return;
  const payload = currentSharePayload();
  const filename = 'type-rivals-' + day + '.png';
  const blob = await buildRivalsCardBlob(payload);
  $('share-status').textContent = downloadCardImage(blob, filename)
    ? 'PNG saved.'
    : 'Could not generate card.';
});
$('share-post').addEventListener('click', async () => {
  if (!lastShare) return;
  const payload = currentSharePayload();
  const filename = 'type-rivals-' + day + '.png';
  const blob = await buildRivalsCardBlob(payload);
  const outcome = await shareAccomplishment({
    title: payload.title,
    text: payload.text,
    url: payload.url,
    blob,
    filename
  });
  if (outcome === 'shared') $('share-status').textContent = 'Shared.';
});
function routeLink() {
  const pattern = location.hash.match(/^#practice=([a-z]{2,3})$/)?.[1];
  if (pattern && hasPair(pattern)) {
    tourStep = null;
    targets = [pattern];
    save('game', 'quick');
    selectMode('drill', false, false);
    return true;
  }
  const duel = decodeChallenge(location.hash, 'duel', rivals.length);
  if (duel) {
    tourGhost = duel;
    enterTour(
      'challenge',
      false,
      rivals.findIndex(rival => rival.course === duel.course)
    );
    return true;
  }
  const heat = location.hash.match(/^#heat(?:=(\d{4}-\d{2}-\d{2}))?$/);
  if (heat) {
    const stamp = Date.parse(heat[1] + 'T00:00:00Z');
    day =
      Number.isFinite(stamp) && heatDay(new Date(stamp)) === heat[1] && heat[1] <= heatDay()
        ? heat[1]
        : heatDay();
    enterTour('heat', false, unlockedRival());
    return true;
  }
  const next = decodeChallenge(location.hash);
  if (next) {
    shared = next;
    course = next.course;
    tourStep = null;
    selectMode('race');
    return true;
  }
  return false;
}
window.addEventListener('hashchange', routeLink);
$('pause').addEventListener('click', () => (state === 'paused' ? resume() : pause()));
$('sound').addEventListener('click', () => {
  sound = !sound;
  save('sound', sound);
  setPreferences({ sound: sound ? 'on' : 'off' });
  setSound();
  if (sound) tone(431);
  if (state === 'racing') focusTyping();
});
$('music').addEventListener('click', () => {
  musicEnabled = !musicEnabled;
  save('music', musicEnabled);
  updateMusic();
  if (state === 'racing') focusTyping();
});
$('pace').addEventListener('change', () => {
  pace = Number($('pace').value);
  save('pace', pace);
  field = rivalsFor(pace, distanceChars);
  render(0);
});
tabs.forEach(tab => tab.addEventListener('click', () => selectMode(tab.dataset.mode, true)));
$('dismiss').addEventListener('click', () => {
  modal.close();
  $('race-next').focus();
});
function continueRace() {
  playFeedback('restart');
  if (tourStep)
    enterTour(
      ['heat', 'challenge'].includes(tourStep) ? tourStep : 'duel',
      true,
      nextRival ?? round
    );
  else selectMode(mode, true, false);
}
$('again').addEventListener('click', continueRace);
$('race-next').addEventListener('click', continueRace);
$('race-retry').addEventListener('click', () => {
  playFeedback('restart');
  selectMode(mode, true, false);
});
modal.addEventListener('close', () => {
  if (state === 'finished' && !modal.open) $('race-next').focus();
});
$('drill-result').addEventListener('click', () =>
  tourStep ? enterTour('pit', true) : selectMode('drill', true)
);
$('tour-tab').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
    return;
  event.preventDefault();
  if (state === 'racing' || state === 'paused') return;
  if (!tourStep || tourStep === 'heat' || tourStep === 'challenge')
    enterTour('duel', false, unlockedRival());
});
$('arcade-tab').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
    return;
  event.preventDefault();
  if (state === 'racing' || state === 'paused') return;
  if (tourStep) enterArcade();
});
$('tour-replay').addEventListener('click', () => {
  playFeedback('restart');
  enterTour('duel', true);
});
$('rival-picker').addEventListener('change', event => {
  const index = Number(event.target.value);
  if (Number.isInteger(index) && index >= 0 && index <= unlockedRival())
    enterTour('duel', false, index);
});
$('heat-tab').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
    return;
  event.preventDefault();
  if (state === 'racing' || state === 'paused') return;
  if (tourStep !== 'heat') {
    day = heatDay();
    enterTour('heat', false, unlockedRival());
  }
});
$('heat-pace').addEventListener('change', event => {
  const next = Number(event.target.value);
  if (dailyPaces.includes(next)) {
    heatPace = next;
    save('heat-pace', next);
    enterTour('heat');
  }
});
$('placement').addEventListener('click', () => enterTour('placement', true));
$('sector-retry').addEventListener('click', () => {
  if (review) enterTour('sector', true);
});
$('fresh-practice').addEventListener('click', () => {
  if (review) enterTour('fresh', true);
});
$('tour-continue').addEventListener('click', () => {
  modal.showModal();
  $('again').focus();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('pagehide', () => musicTrack?.pause());
window.addEventListener('storage', event => {
  if (event.key === 'keyshift-music' || event.key === null) {
    musicEnabled = load('music', false) === true;
    updateMusic();
  }
});
new ResizeObserver(() => {
  if (run) makeRows();
}).observe($('prompt'));
document.fonts.ready.then(() => makeRows());
const viewport = window.visualViewport;
viewport?.addEventListener('resize', () => {
  if (document.activeElement === capture && viewport.height < window.innerHeight * 0.76) {
    const bottom = $('console').getBoundingClientRect().bottom;
    if (bottom > viewport.offsetTop + viewport.height - 10)
      $('console').scrollIntoView({ block: 'center' });
  }
});
mountPreferences($('race-preferences'));
window.addEventListener('prompt-preferences', () => {
  sound = soundPreference(load('sound', true));
  setSound();
  if (run) makeRows();
});
function applyRivalsPathname({ pushUrl = false } = {}) {
  const route = routeByPath(location.pathname);
  const rivalsMode = route?.state?.rivalsMode;
  if (rivalsMode === 'quick') {
    enterArcade(false, { pushUrl });
    return;
  }
  if (rivalsMode === 'heat') {
    day = heatDay();
    enterTour('heat', false, unlockedRival(), { pushUrl });
    return;
  }
  if (rivalsMode === 'tour') {
    enterTour('duel', false, unlockedRival(), { pushUrl });
    return;
  }
  if (load('game', null) === 'quick') enterArcade(false, { pushUrl: false });
  else enterTour('duel', false, round, { pushUrl: false });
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
  const link = event.target.closest?.('#page-seo-guide-slot a[href]');
  if (!link) return;
  let url;
  try {
    url = new URL(link.href, location.href);
  } catch {
    return;
  }
  if (url.origin !== location.origin) return;
  const target = routeByPath(url.pathname);
  if (target?.app !== 'rivals') return;
  event.preventDefault();
  if (state === 'racing' || state === 'paused') return;
  if (target.state?.rivalsMode === 'quick') enterArcade();
  else if (target.state?.rivalsMode === 'heat') {
    day = heatDay();
    enterTour('heat', false, unlockedRival());
  } else enterTour('duel', false, unlockedRival());
});
window.addEventListener('popstate', () => {
  if (!routeLink()) applyRivalsPathname({ pushUrl: false });
});
setSound();
if (!routeLink()) {
  applyRivalsPathname({ pushUrl: false });
}
