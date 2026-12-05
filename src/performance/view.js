// view.js — DOM shell for the Performance trainer.
//
// Owns the trainer's page structure, exercise flow, live session wiring
// and every render of results, insights and history. The logic behind the
// page lives in tested modules: engine.js (typing sessions and pattern
// statistics), learner.js (retention schedule), adaptation.js (practice
// recommendations), state.js (persisted state) and view-format.js (the
// exact strings this shell displays).
import { hasPair } from '../../keyshift/engine.js';
import { emulateKeyEvent } from '../keyboard-layout.js';
import {
  buildTestShare,
  copyCardImage,
  downloadCardImage,
  renderShareCard,
  shareAccomplishment,
  shareActionLabel
} from '../share-card.js';
import {
  createLearner,
  reviewsDue,
  interventionFor,
  noteDrill,
  noteTransfer,
  assessRetention,
  paceTarget,
  learnerOverview
} from './learner.js';
import { exportProgress, importProgress } from './backup.js';
import { layouts } from './layouts.js';
import {
  drillPhases,
  patternMeasurement,
  choosePracticePattern,
  recommendPractice,
  recordDrill,
  checkTransfer
} from './adaptation.js';
import { TypingSession, rankPatterns, mergePatterns, benchmark } from './engine.js';
import { escapeHtml as escapeText } from '../util.js';
import { defaultPerformanceState, loadPerformanceState, PERFORMANCE_STORAGE_KEY } from './state.js';
import { formatDiagnosis, formatResultCopy, formatSpeed, textLabels } from './view-format.js';
import { makePages, loadLiterature, precisionPages } from './content.js';
const exercises = {
  baseline: {
    name: 'Baseline test',
    tag: '60 SECOND BENCHMARK',
    duration: 60,
    rounds: 1,
    description: 'A clean, repeatable measure of your sustained pace.',
    coach:
      'Settle into your natural speed. Aim for 98% accuracy or better. Correct errors with Backspace; the passage will not stop you.'
  },
  patterns: {
    name: 'Transition practice',
    tag: 'CHECK · PRACTICE · RETEST',
    duration: 30,
    rounds: 3,
    description: 'Words containing one selected pattern, with checks before and after practice.',
    coach:
      'Read the focus pattern as one movement. Start clean, then smooth out the hesitation. Keep your eyes a word or two ahead.'
  },
  bursts: {
    name: 'Speed bursts',
    tag: '3 × 15 SECOND BURSTS',
    duration: 15,
    rounds: 3,
    description: 'A little above your baseline, with a break between efforts.',
    coach:
      'Aim just above your comfortable pace while keeping accuracy at 98% or better. Relax between bursts; forcing every stroke is not the goal.'
  },
  precision: {
    name: 'Accuracy practice',
    tag: '45 SECOND PRACTICE',
    duration: 45,
    rounds: 1,
    description: 'Capitalization, punctuation, numbers and correction control.',
    coach:
      'Work at a pace that allows accurate entries. Correct a mistake when you notice it. Ctrl+Backspace deletes a word on most systems; Option+Delete does so on macOS.'
  },
  rhythm: {
    name: 'Reading and rhythm',
    tag: '60 SECOND PRACTICE',
    duration: 60,
    rounds: 1,
    description: 'Practice reading ahead while maintaining a comfortable pace.',
    coach:
      'Read the next word before finishing the current one. Keep the pace comfortable and use the next-passage preview.'
  },
  review: {
    name: 'Retention review',
    tag: '60 SECOND REVIEW',
    duration: 60,
    rounds: 1,
    description: 'Check previously practiced patterns in unfamiliar text.',
    coach:
      'Type normally. This review contributes independent observations to skills that are due for a delayed check.'
  },
  endurance: {
    name: 'Endurance test',
    tag: '120 SECOND ENDURANCE',
    duration: 120,
    rounds: 1,
    description: 'Find out whether your pace holds as the test goes on.',
    coach:
      'Start at a pace you can keep. Read in phrases, release unnecessary tension, and finish as smoothly as you started.'
  }
};
export function initPerformance(
  root,
  {
    // All callbacks default to no-ops so the trainer can be embedded
    // (tests, the home page) without wiring every integration.
    onKey = () => {
      /* default: no key callback */
    },
    onGuide = () => {
      /* default: no guide callback */
    },
    onLayout = () => {
      /* default: no layout callback */
    },
    onFoundations = () => {
      /* default: no foundations callback */
    },
    initialExercise = 'baseline',
    initialLayout = null,
    onRouteChange = () => {
      /* default: no route-change callback */
    }
  } = {}
) {
  const EMULATE_STORAGE = '200wpm-emulate-layout';
  let emulateLayout = false;
  try {
    emulateLayout = localStorage.getItem(EMULATE_STORAGE) === '1';
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }
  let saved = loadPerformanceState(),
    exercise = exercises[initialExercise] ? initialExercise : 'baseline',
    content = 'prose',
    active = false,
    round = 0,
    session = null,
    timer = null,
    rounds = [],
    focus = [],
    target = 110,
    lastSummary = null,
    interrupted = false,
    drillCheck = null,
    generalBefore = null,
    transferChecks = [],
    reviewOutcomes = [],
    kind = 'prose',
    level = saved.level,
    profileId = saved.activeProfile,
    phases = drillPhases,
    method = { technique: 'rhythm', duration: 30, instruction: '' },
    precisionCategory = 'punctuation',
    renderedText = '',
    renderedPage = -1,
    textSpans = [],
    contextRequest = 0,
    focusFromTest = false,
    resultShownAt = 0;
  if (initialLayout && layouts[initialLayout]) {
    const activeProf = saved.profiles.find(item => item.id === profileId) || saved.profiles[0];
    if (activeProf) activeProf.layout = initialLayout;
  }
  root.innerHTML = `<section class="profile-controls" aria-label="Practice profile"><label>KEYBOARD<select id="perf-profile"></select></label><label>LAYOUT<select id="perf-layout">${Object.entries(
    layouts
  )
    .map(([key, value]) => `<option value="${key}">${value.name}</option>`)
    .join(
      ''
    )}</select></label><label id="perf-emulate-wrap" class="perf-emulate-toggle" hidden><input type="checkbox" id="perf-emulate"> Emulate on QWERTY</label><label>TEXT LEVEL<select id="perf-level"><option value="simple">Short words / simpler text</option><option value="standard">Standard</option></select></label><button type="button" id="perf-add-profile">ADD KEYBOARD</button><div class="backup-controls"><button type="button" id="perf-export">BACKUP</button><button type="button" id="perf-import">RESTORE</button><input id="perf-import-file" type="file" accept="application/json,.json" hidden></div><p id="perf-save-status" role="status"></p></section><section class="performance-layout"><aside class="performance-plan"><div class="kicker">YOUR PERFORMANCE PLAN <span>↗</span></div><h3>Exercises</h3><p>Select an exercise or use the recommendation below.</p><div class="exercise-list">${Object.entries(
    exercises
  )
    .map(
      ([key, item], i) =>
        `<button type="button" class="exercise-button ${i === 0 ? 'active' : ''}" data-exercise="${key}"><div><strong>${item.name}</strong><small>${item.tag}</small></div></button>`
    )
    .join(
      ''
    )}</div><div class="performance-tip"><span>RECOMMENDED</span><strong id="perf-recommend-title"></strong><p id="perf-recommend-reason"></p><button type="button" id="perf-recommend-start">START RECOMMENDED EXERCISE ↗</button></div><button type="button" class="text-button" id="perf-reset-data">RESET PERFORMANCE DATA</button></aside>
  <div class="performance-main"><div class="performance-console"><header class="performance-heading"><div><div class="kicker" id="perf-tag"></div><h2 id="perf-title"></h2><p id="perf-description"></p></div><div class="perf-header-controls"><label class="content-picker"><span id="perf-content-label">PRACTICE TEXT</span><select id="perf-content"><option value="prose">Real prose</option><option value="words">English words</option><option value="mixed">Mixed text</option><option value="literary">Literary prose</option></select></label><button type="button" id="perf-guide-btn" class="perf-guide-toggle" aria-expanded="false" aria-controls="perf-guide">Hand guide</button></div></header><details class="perf-coach-details" id="perf-coach-details"><summary>Coach tip</summary><div class="performance-coach"><span>✳</span><p id="perf-coach"></p></div></details><div class="performance-metrics"><div><span>NET WPM</span><strong id="perf-wpm">—</strong></div><div><span>ACCURACY</span><strong id="perf-accuracy">100<small>%</small></strong></div><div><span>TIME LEFT</span><strong id="perf-time">1:00</strong></div><div class="target-stat"><span id="perf-goal-label">ACCURACY TARGET</span><strong id="perf-goal">98<small>%</small></strong></div></div><div class="pace-guide" id="perf-pace" hidden><label><input type="checkbox" id="perf-pacer-toggle" checked> PACE GUIDE</label><span>Follow the faint marker. The words stay still.</span><strong id="perf-pace-status"></strong></div><div class="performance-passage" id="perf-passage"><div id="perf-text" class="performance-text" aria-label="Practice passage"></div><textarea id="perf-input" aria-label="Type the practice passage" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div><div class="typing-focus-cue"><button type="button" data-focus-typing="perf-input" aria-controls="perf-input">Click or tap to type</button><span class="typing-active">Typing active</span></div><details class="advanced-guide" id="perf-guide"><summary>Hand &amp; keyboard guide <span>OPTIONAL</span></summary><div id="perf-guide-slot"></div></details><div class="performance-hint"><span id="perf-hint">Start typing · Backspace corrects mistakes</span><span id="perf-round"></span></div><div class="performance-toolbar"><span id="perf-formula">5 correct characters = 1 word. Timer starts on your first typed character.</span><button type="button" id="perf-restart" class="ui-restart"><svg class="ui-icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#ui-restart"/></svg> Restart</button></div><section id="perf-result" class="performance-result" tabindex="-1" hidden aria-live="polite"><div class="result-heading"><div><div class="kicker" id="perf-result-label">SESSION COMPLETE</div><h3 id="perf-result-title"></h3></div><span id="perf-result-score"></span></div><p id="perf-result-copy"></p><div id="perf-diagnosis" class="session-diagnosis"></div><div id="perf-series" class="performance-series"></div><div id="perf-round-results" class="performance-round-results"></div><div id="perf-drill-comparison" class="drill-comparison" hidden></div><div class="result-actions"><button type="button" id="perf-next" class="primary-button"></button><button type="button" id="perf-repeat" class="perf-secondary-btn">Repeat exercise</button><a id="perf-race-pattern" class="text-button" hidden></a><button type="button" id="perf-placement" class="text-button" hidden>OPEN TOUCH-TYPING LESSONS</button></div><div id="perf-share-bar" class="perf-share-bar" hidden><button type="button" id="perf-copy-card">Copy card</button><button type="button" id="perf-save-card">Save PNG</button><button type="button" id="perf-post-share">Share</button><button type="button" id="perf-copy-text">Copy result</button><span id="perf-share-status" role="status"></span></div></section></div>
  <div class="performance-insights"><section class="personal-record"><div class="kicker">YOUR CLEAN 60-SECOND BEST</div><div class="record-number" id="perf-best">— <small>WPM</small></div><p id="perf-best-note">Finish a baseline at 98% accuracy or better.</p><svg id="perf-history-chart" viewBox="0 0 280 65" aria-label="Recent clean baseline speed" role="img"></svg><div class="record-caption"><span id="perf-chart-label">YOUR BENCHMARKS WILL APPEAR HERE</span><span id="perf-baseline"></span></div></section><section class="transition-card"><div class="kicker">TRANSITION MEASUREMENTS</div><h3>Timing and errors</h3><div id="perf-patterns"></div><p class="pattern-note">Approximate timing per transition. Pauses over 1.5s and corrections are excluded from timing samples. Mistake rates affect the ranking. Drills are measured separately from regular text. Layout-based transition classes are compared when enough peer samples exist.</p></section></div>
  <section class="skill-card"><div class="kicker">RETAINED SKILLS AND REVIEWS</div><p class="skill-rules">Reliable follows a successful delayed check; retained requires a second successful review several days later.</p><div id="perf-skills"></div></section><section class="performance-history"><div class="history-heading"><div><div class="kicker">PRACTICE HISTORY</div><h3>Your recent practice</h3></div><span>RECORDS STAY ON THIS DEVICE</span></div><div class="performance-table-wrap"><table><thead><tr><th>EXERCISE</th><th>TEXT</th><th>NET WPM</th><th>ACCURACY</th><th>WHEN</th></tr></thead><tbody id="perf-history"></tbody></table></div></section><details class="text-sources"><summary>Text sources and assessment rules</summary><p>Practice and assessment passages use separate original text families. Recent assessment passages are avoided when alternatives are available. Literary excerpts are from public-domain works by Lewis Carroll, Arthur Conan Doyle, and Jane Austen.</p><a href="/assets/text-sources.json" target="_blank" rel="noreferrer">Source list</a> · <a href="/assets/gutenberg-license.txt" target="_blank" rel="noreferrer">Project Gutenberg license</a></details></div></section>`;
  const $ = selector => root.querySelector(selector),
    input = $('#perf-input'),
    consoleEl = $('.performance-console');
  function profile() {
    return saved.profiles.find(item => item.id === profileId) || saved.profiles[0];
  }
  function syncEmulateUi() {
    try {
      emulateLayout = localStorage.getItem(EMULATE_STORAGE) === '1';
    } catch {
      /* storage unavailable or corrupt: use the in-memory default for this key */
    }
    const isQwerty = profile().layout === 'qwerty';
    $('#perf-emulate-wrap').hidden = isQwerty;
    $('#perf-emulate').checked = emulateLayout;
  }
  function setContext() {
    const current = profile();
    profileId = current.id;
    content =
      current.id === 'default' && current.layout === 'qwerty' && level === 'standard'
        ? `${kind}@3`
        : `${current.id}:${current.layout}:${kind}:${level}`;
    saved.patterns[content] ||= {};
    saved.practice[content] ||= {};
    saved.learners[content] ||= createLearner();
    saved.seen[content] ||= [];
    saved.activeProfile = profileId;
    saved.level = level;
    $('#perf-profile').innerHTML = saved.profiles
      .map(item => `<option value="${escapeText(item.id)}">${escapeText(item.name)}</option>`)
      .join('');
    $('#perf-profile').value = profileId;
    $('#perf-layout').value = current.layout;
    $('#perf-level').value = level;
    $('#perf-guide').hidden = false;
    $('#perf-guide-btn').hidden = false;
    syncEmulateUi();
    onLayout(current.layout);
  }
  function syncGuideUi() {
    const open = $('#perf-guide').open && !$('#perf-guide').hidden;
    consoleEl.classList.toggle('perf-guide-open', open);
    $('#perf-guide-btn').setAttribute('aria-expanded', String(open));
    $('#perf-guide-btn').textContent = open ? 'Hide hand guide' : 'Hand guide';
    if (open) $('#perf-coach-details').open = false;
    onGuide(open, $('#perf-guide-slot'));
  }
  function learner() {
    return saved.learners[content];
  }
  function updatePacer() {
    const old = $('#perf-text .pace-marker');
    if (old) old.classList.remove('pace-marker');
    if (!['bursts', 'rhythm', 'endurance'].includes(exercise) || !target) return;
    const metrics = session.metrics();
    $('#perf-pace-status').textContent =
      metrics.seconds < 5
        ? `${target} WPM TARGET`
        : metrics.netWpm >= target
          ? 'ON PACE'
          : `${Math.max(0, target - metrics.netWpm).toFixed(0)} WPM TO TARGET`;
    if (!$('#perf-pacer-toggle').checked || session.state !== 'running') return;
    const position = Math.floor(((target * 5) / 60) * metrics.seconds) - session.completedConsumed;
    const span =
      $('#perf-text').children[Math.max(0, Math.min(session.target.length - 1, position))];
    span?.classList.add('pace-marker');
  }

  function persist() {
    try {
      localStorage.setItem(PERFORMANCE_STORAGE_KEY, JSON.stringify(saved));
      $('#perf-save-status').textContent = '';
    } catch {
      $('#perf-save-status').textContent =
        'Progress could not be saved. Export a backup before closing this page.';
    }
  }
  function baseline() {
    return benchmark(saved.history, content);
  }
  function recommendation() {
    if (exercise === 'patterns' && session?.state === 'complete' && round < 2 && rounds.length)
      return {
        exercise: 'patterns',
        continueDrill: true,
        reason: `Continue with ${phases[round + 1].name.toLowerCase()} for the same pattern before evaluating the drill.`
      };
    return recommendPractice({
      history: saved.history,
      patterns: saved.patterns[content],
      practice: saved.practice[content],
      content,
      learner: learner(),
      layout: profile().layout
    });
  }
  function chooseFocus() {
    return [
      choosePracticePattern(
        saved.patterns[content],
        saved.practice[content],
        Date.now(),
        profile().layout
      ).pattern
    ];
  }
  function renderRecommendation() {
    const next = recommendation();
    $('#perf-recommend-title').textContent = next.stop
      ? 'Session complete'
      : exercises[next.exercise].name;
    $('#perf-recommend-reason').textContent = next.reason;
    $('#perf-recommend-start').textContent = next.stop
      ? 'START A NEW SESSION'
      : next.continueDrill
        ? 'CONTINUE TO NEXT PHASE ↗'
        : 'START RECOMMENDED EXERCISE ↗';
  }
  function stop() {
    clearInterval(timer);
    timer = null;
  }
  function newRound() {
    stop();
    interrupted = false;
    renderedText = '';
    renderedPage = -1;
    const config = exercises[exercise];
    session = new TypingSession({
      duration: exercise === 'patterns' ? phases[round].duration : config.duration,
      pages:
        exercise === 'precision'
          ? precisionPages(precisionCategory)
          : makePages(
              kind,
              exercise === 'patterns' ? focus : [],
              Math.random,
              exercise === 'patterns' ? phases[round].density : 0.75,
              {
                pool: ['baseline', 'review', 'endurance'].includes(exercise)
                  ? 'assessment'
                  : 'practice',
                level,
                recent: saved.seen[content],
                style: exercise === 'patterns' && round === 1 ? method.technique : null,
                reviewPatterns:
                  exercise === 'review' ? reviewsDue(learner()).map(item => item.pattern) : []
              }
            )
    });
    input.value = '';
    input.disabled = false;
    consoleEl.classList.remove('perf-finished');
    $('#perf-result').hidden = true;
    $('#perf-share-bar').hidden = true;
    $('#perf-drill-comparison').hidden = true;
    $('#perf-hint').textContent = 'Start typing · Backspace corrects mistakes';
    $('#perf-round').textContent = `ROUND ${round + 1} / ${config.rounds}`;
    updateHeading();
    renderText();
    renderMetrics();
    renderRecommendation();
  }
  function selectExercise(key, focusInput = false, requestedPattern = null) {
    focusFromTest = !!requestedPattern;
    exercise = key;
    round = 0;
    rounds = [];
    lastSummary = null;
    drillCheck = null;
    transferChecks = [];
    focus = requestedPattern ? [requestedPattern] : chooseFocus();
    generalBefore = patternMeasurement(focus[0], saved.patterns[content][focus[0]]);
    precisionCategory = recommendation().category || 'punctuation';
    target = ['rhythm', 'endurance'].includes(exercise)
      ? baseline()
        ? Math.round(
            baseline() *
              (exercise === 'rhythm'
                ? 0.95
                : saved.history
                      .filter(item => item.content === content && item.exercise === 'endurance')
                      .at(-1)?.fade < -8
                  ? 0.92
                  : 1)
          )
        : null
      : paceTarget(saved.history, content);
    const selected = choosePracticePattern(
      saved.patterns[content],
      saved.practice[content],
      Date.now(),
      profile().layout
    );
    method = interventionFor(learner(), focus[0], focusFromTest ? {} : selected.measurement || {});
    phases = drillPhases.map((item, index) =>
      index === 1 ? { ...item, duration: method.duration } : item
    );
    root
      .querySelectorAll('[data-exercise]')
      .forEach(button => button.classList.toggle('active', button.dataset.exercise === key));
    newRound();
    if (focusInput) input.focus({ preventScroll: true });
  }
  function updateHeading() {
    $('#perf-content-label').textContent =
      exercise === 'patterns' ? 'MEASUREMENT PROFILE' : 'PRACTICE TEXT';
    $('#perf-pace').hidden = !['bursts', 'rhythm', 'endurance'].includes(exercise) || !target;
    const config = exercises[exercise];
    $('#perf-tag').textContent =
      exercise === 'patterns'
        ? `${phases[round].name.toUpperCase()} · ${session.duration} SECONDS`
        : config.tag;
    $('#perf-title').textContent = config.name;
    $('#perf-description').textContent = config.description;
    $('#perf-coach').textContent =
      (exercise === 'patterns' && round === 1
        ? method.instruction + (method.reason ? ' ' + method.reason : '')
        : config.coach) +
      (exercise === 'patterns'
        ? ` ${phases[round].name}: ${focus[0].toUpperCase()}. ${focusFromTest ? 'Selected from your typing test. The first round checks it on separate text.' : choosePracticePattern(saved.patterns[content], saved.practice[content], Date.now(), profile().layout).evidence === 'measured' ? 'Selected from regular-text measurements.' : 'Starter pattern; no personal weakness has been confirmed for this selection.'} ${round === 1 ? 'The pattern is more frequent in this practice round.' : 'This check uses a lower pattern frequency so it can be compared with the other check.'}`
        : exercise === 'bursts'
          ? ` ${target ? `This round's target is ${target ?? 'unavailable until a baseline'} WPM.` : 'Complete a clean baseline to establish a measured pace target.'}`
          : '');
    $('#perf-goal-label').textContent =
      exercise === 'bursts'
        ? 'PACE TARGET'
        : exercise === 'patterns'
          ? 'FOCUS PATTERN'
          : 'ACCURACY TARGET';
    $('#perf-goal').innerHTML =
      exercise === 'bursts'
        ? `${target ?? '—'}<small> WPM</small>`
        : exercise === 'patterns'
          ? escapeText(focus[0].toUpperCase())
          : '98<small>%</small>';
  }
  function renderText() {
    const text = session.target,
      alignment = session.alignment,
      pattern = exercise === 'patterns' ? focus[0] : null,
      textEl = $('#perf-text');
    if (renderedText !== text || renderedPage !== session.pageIndex) {
      const fragment = document.createDocumentFragment();
      textSpans = [];
      for (let i = 0; i < text.length; i++) {
        const span = document.createElement('span');
        span.className = 'p-char';
        span.textContent = text[i];
        if (pattern) {
          for (let offset = 0; offset < pattern.length; offset++) {
            const begin = i - offset;
            if (begin >= 0 && text.toLowerCase().slice(begin, begin + pattern.length) === pattern) {
              span.classList.add('focus-pattern');
              break;
            }
          }
        }
        textSpans.push(span);
        fragment.appendChild(span);
      }
      const upcoming = document.createElement('span');
      upcoming.className = 'p-upcoming';
      const nextChunk = session.pages[(session.pageIndex + 1) % session.pages.length] || '';
      const afterChunk =
        session.pages.length > 2
          ? session.pages[(session.pageIndex + 2) % session.pages.length] || ''
          : '';
      upcoming.textContent = (nextChunk + afterChunk).slice(0, 260);
      fragment.appendChild(upcoming);
      textEl.replaceChildren(fragment);
      textEl.setAttribute('aria-label', text);
      $('#perf-input').setAttribute('aria-describedby', 'perf-text perf-hint');
      renderedText = text;
      renderedPage = session.pageIndex;
      textEl.scrollTop = 0;
    }
    const insertionAnchors = new Set(
      alignment.edits.filter(edit => edit.kind === 'insertion').flatMap(edit => edit.refs)
    );
    textSpans.forEach((span, i) => {
      span.classList.toggle('right', alignment.status[i] === 'match');
      span.classList.toggle(
        'wrong',
        ['substitution', 'transposition'].includes(alignment.status[i])
      );
      span.classList.toggle('omitted', alignment.status[i] === 'omission');
      span.classList.toggle('insertion-anchor', insertionAnchors.has(i));
      span.classList.toggle('current', i === alignment.cursor && session.state !== 'complete');
    });
    const activeSpan = textSpans[Math.min(alignment.cursor, Math.max(0, textSpans.length - 1))];
    if (activeSpan && textEl.clientHeight) {
      const lineHeight = parseFloat(getComputedStyle(textEl).lineHeight) || 34;
      const desired = Math.max(0, activeSpan.offsetTop - lineHeight * 0.45);
      if (Math.abs(textEl.scrollTop - desired) > 2) textEl.scrollTop = desired;
    }
    updatePacer();
    onKey(session.state === 'complete' ? null : session.nextKey);
  }
  function renderMetrics() {
    const metrics = session.metrics(),
      secondsLeft =
        session.state === 'ready'
          ? session.duration
          : Math.max(0, Math.ceil(session.duration - metrics.seconds));
    $('#perf-wpm').textContent =
      metrics.seconds >= 5 || session.state === 'complete' ? formatSpeed(metrics.netWpm) : '—';
    $('#perf-accuracy').innerHTML = `${metrics.accuracy.toFixed(2)}<small>%</small>`;
    $('#perf-time').textContent =
      `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;
    if (session.state !== 'ready')
      $('#perf-formula').textContent =
        `${metrics.correct} correct characters ÷ 5 over ${metrics.seconds.toFixed(1)}s · raw ${formatSpeed(metrics.rawWpm)} WPM`;
    else
      $('#perf-formula').textContent =
        '5 correct characters = 1 word. Timer starts on your first typed character.';
    updatePacer();
  }
  function finishRound() {
    stop();
    input.disabled = true;
    lastSummary = session.summary();
    const { patterns, ...record } = lastSummary;
    const row = {
      ...record,
      exercise,
      content,
      textKind: kind,
      profileId,
      level,
      layout: profile().layout,
      scoringVersion: 3,
      corpusVersion: session.pages.corpusVersion,
      duration: session.duration,
      date: new Date().toISOString(),
      target: exercise === 'bursts' ? target : null
    };
    if (exercise === 'patterns') {
      row.focusPattern = focus[0];
      row.phase = phases[round].name;
      row.measurement = patternMeasurement(focus[0], patterns[focus[0]]);
    }
    saved.history.push(row);
    saved.history = saved.history.slice(-1200);
    rounds.push(row);
    transferChecks = [];
    reviewOutcomes = [];
    if (['baseline', 'endurance', 'review'].includes(exercise)) {
      mergePatterns(saved.patterns[content], patterns);
      transferChecks = checkTransfer(saved.practice[content], patterns);
      noteTransfer(learner(), transferChecks);
      reviewOutcomes = assessRetention(learner(), patterns);
      const used = session.pages.pageIds?.slice(0, session.pageIndex + 2).flat() || [];
      saved.seen[content] = [...new Set([...saved.seen[content], ...used])].slice(-1000);
    }
    if (exercise === 'patterns' && round === 2) {
      drillCheck = recordDrill(
        saved.practice[content],
        focus[0],
        rounds[0].measurement,
        row.measurement,
        generalBefore
      );
      noteDrill(learner(), focus[0], drillCheck, generalBefore, method.technique);
    }
    target = paceTarget(saved.history, content);
    persist();
    renderMetrics();
    renderText();
    renderInsights();
    showResult(row);
    onKey(null);
  }
  let lastShareSpec = null;
  function showResult(row) {
    const race = $('#perf-race-pattern'),
      pattern = exercise === 'patterns' && round === 2 && hasPair(focus[0]) ? focus[0] : null;
    race.hidden = !pattern;
    if (pattern) {
      race.href = '/rivals/#practice=' + encodeURIComponent(pattern);
      race.textContent = 'Race this transition';
    }
    const config = exercises[exercise],
      more = round + 1 < config.rounds;
    const priorClean = saved.history
      .slice(0, -1)
      .filter(
        item => item.content === content && item.exercise === exercise && item.accuracy >= 98
      );
    const prevBest = priorClean.length
      ? Math.round(Math.max(...priorClean.map(item => item.netWpm)))
      : 0;
    const isPB = row.accuracy >= 98 && Math.round(row.netWpm) > prevBest && row.netWpm > 0;
    $('#perf-result-label').textContent = isPB
      ? 'NEW PERSONAL BEST'
      : more
        ? 'ROUND COMPLETE'
        : 'SESSION COMPLETE';
    $('#perf-result-title').textContent = isPB
      ? prevBest > 0
        ? `New personal best · +${Math.round(row.netWpm) - prevBest} WPM`
        : 'New personal best'
      : more
        ? 'Round complete'
        : 'Session complete';
    $('#perf-result-score').textContent = `${formatSpeed(row.netWpm)} WPM`;
    $('#perf-placement').hidden =
      exercise !== 'baseline' || (row.netWpm >= 45 && row.accuracy >= 90);
    $('#perf-result-copy').textContent = formatResultCopy(row, {
      exercise,
      round,
      focusPattern: focus[0],
      phaseName: phases[round].name,
      target,
      baselineWpm: exercise === 'baseline' ? baseline() : null,
      more,
      transferChecks,
      reviewOutcomes
    });
    $('#perf-diagnosis').innerHTML = formatDiagnosis(row);
    const max = Math.max(1, ...row.series.map(point => point.wpm));
    $('#perf-series').innerHTML =
      `<div class="series-caption">${row.duration >= 60 ? '10' : '5'}-SECOND WINDOWS · NET WPM</div><div class="series-bars">${row.series.map(point => `<div title="${point.second}s: ${formatSpeed(point.wpm)} WPM"><span>${Math.round(point.wpm)}</span><i style="height:${Math.max(3, (point.wpm / max) * 65)}px"></i><small>${point.second}s</small></div>`).join('')}</div>`;
    $('#perf-round-results').innerHTML =
      config.rounds > 1
        ? rounds
            .map(
              (item, i) =>
                `<span>ROUND ${i + 1} <strong>${formatSpeed(item.netWpm)}</strong> WPM · ${item.accuracy.toFixed(2)}%</span>`
            )
            .join('')
        : '';
    $('#perf-next').textContent = more
      ? exercise === 'patterns'
        ? `START ${phases[round + 1].name.toUpperCase()} · ${phases[round + 1].duration}s ↗`
        : 'START NEXT ROUND ↗'
      : `NEXT: ${exercises[nextExercise()].name.toUpperCase()} ↗`;
    $('#perf-repeat').hidden = false;
    $('#perf-repeat').textContent = `Repeat ${config.name.toLowerCase()}`;
    const day = new Date().toISOString().slice(0, 10);
    const sharePayload = buildTestShare({
      wpm: Math.round(row.netWpm),
      raw: Math.round(row.rawWpm),
      accuracy: Number(row.accuracy.toFixed(1)),
      consistency: null,
      caption: `${config.name} (${row.duration}s)`,
      isPB,
      previousBest: prevBest,
      url: 'https://200wpm.com/#performance'
    });
    lastShareSpec = { row, config, day, isPB, payload: sharePayload };
    $('#perf-share-bar').hidden = false;
    $('#perf-copy-card').dataset.highlight = isPB ? 'true' : 'false';
    $('#perf-copy-card').textContent = isPB ? 'Copy PB card' : 'Copy card';
    $('#perf-post-share').textContent = shareActionLabel();
    $('#perf-share-status').textContent = '';
    renderComparison();
    consoleEl.classList.add('perf-finished');
    resultShownAt = performance.now();
    $('#perf-result').hidden = false;
    $('#perf-hint').textContent = 'COMPLETE · YOUR RESULT IS SAVED';
    $('#perf-result').focus({ preventScroll: true });
  }
  function buildPerfCardBlob() {
    if (!lastShareSpec) return Promise.resolve(null);
    const { row, config, day, payload } = lastShareSpec;
    return renderShareCard({
      theme: 'paper',
      brand: '200 WPM',
      badge: payload.badge,
      context: `${config.name} · ${row.duration}s  ·  ${day}`,
      wpm: Math.round(row.netWpm),
      metrics: [
        `${row.accuracy.toFixed(1)}% accuracy`,
        `${Math.round(row.rawWpm)} raw WPM`,
        `${row.duration}s`
      ],
      footer: '200wpm.com/#performance  ·  Adaptive Typing Practice'
    });
  }
  function nextExercise() {
    return focusFromTest && exercise === 'patterns' && round === 2
      ? 'baseline'
      : recommendation().exercise;
  }
  function renderComparison() {
    const panel = $('#perf-drill-comparison');
    panel.hidden = !drillCheck;
    if (!drillCheck) return;
    const { before, after, status, change, errorChange } = drillCheck;
    const description =
      status === 'insufficient'
        ? 'At least 8 clean timings are required in both checks. Continue collecting measurements before drawing a conclusion.'
        : `Retest timing: ${Math.abs(change).toFixed(1)}% ${change < 0 ? 'faster' : 'slower'}. Incorrect occurrences changed by ${errorChange >= 0 ? '+' : ''}${errorChange.toFixed(1)} percentage points. ${status === 'accuracy-tradeoff' ? 'The faster timing came with more errors.' : ''}`;
    panel.innerHTML = `<div class="kicker">${escapeText(focus[0].toUpperCase())} · INITIAL CHECK VS RETEST</div><div class="drill-values"><div><span>INITIAL CHECK</span><strong>${before.ms === null ? '—' : Math.round(before.ms)}<small> ms / transition</small></strong><p>${before.samples} clean timings · ${(before.errorRate * 100).toFixed(1)}% incorrect</p></div><div><span>RETEST</span><strong>${after.ms === null ? '—' : Math.round(after.ms)}<small> ms / transition</small></strong><p>${after.samples} clean timings · ${(after.errorRate * 100).toFixed(1)}% incorrect</p></div></div><p>${escapeText(description)}</p><p>Both checks use fresh words and the same sampling mix. Short-term repetition can improve this score without improving regular typing.</p>`;
  }
  function renderInsights() {
    renderRecommendation();
    renderSkills();
    const clean = saved.history.filter(
        item => item.content === content && item.exercise === 'baseline' && item.accuracy >= 98
      ),
      best = clean.length ? Math.max(...clean.map(item => item.netWpm)) : null;
    $('#perf-best').innerHTML = `${best === null ? '—' : formatSpeed(best)} <small>WPM</small>`;
    $('#perf-best-note').textContent =
      best === null
        ? 'Finish a 60-second baseline at 98% accuracy or better.'
        : `${textLabels[kind]} · ${escapeText(profile().name)} · ${level} · at least 98% accuracy`;
    $('#perf-baseline').textContent = baseline() ? `BASELINE ${Math.round(baseline())}` : '';
    const chart = clean.slice(-12).map(item => item.netWpm);
    if (chart.length) {
      const min = Math.min(...chart) - 5,
        max = Math.max(...chart) + 5,
        points = chart
          .map(
            (value, i) =>
              `${chart.length === 1 ? 140 : 8 + (i / (chart.length - 1)) * 264},${56 - ((value - min) / (max - min)) * 46}`
          )
          .join(' ');
      $('#perf-history-chart').innerHTML =
        `<line x1="0" y1="60" x2="280" y2="60" stroke="#d8e2d0"/><polyline points="${points}" fill="none" stroke="#829d6b" stroke-width="2.5"/>${chart.map((value, i) => `<circle cx="${chart.length === 1 ? 140 : 8 + (i / (chart.length - 1)) * 264}" cy="${56 - ((value - min) / (max - min)) * 46}" r="3" fill="#829d6b"><title>${formatSpeed(value)} WPM</title></circle>`).join('')}`;
      $('#perf-chart-label').textContent =
        `LAST ${chart.length} CLEAN BENCHMARK${chart.length === 1 ? '' : 'S'}`;
    } else {
      $('#perf-history-chart').innerHTML = '';
      $('#perf-chart-label').textContent = 'YOUR BENCHMARKS WILL APPEAR HERE';
    }
    const ranked = rankPatterns(saved.patterns[content], profile().layout).slice(0, 5);
    $('#perf-patterns').innerHTML = ranked.length
      ? ranked
          .map(
            item =>
              `<div class="transition-row"><strong>${escapeText(item.pattern)}</strong><div><b>${Math.round(item.ms)} <small>ms / transition</small></b><span>${item.samples} timings · ${(item.errorRate * 100).toFixed(1)}% incorrect · ${item.class.replaceAll('-', ' ')} · ${item.evidence}</span></div></div>`
          )
          .join('')
      : '<p class="empty-patterns">Finish a regular-text test to collect timing evidence. Starter drills are available, but will not be labeled as personal weaknesses.</p>';
    const recent = saved.history.slice(-8).reverse();
    $('#perf-history').innerHTML = recent.length
      ? recent
          .map(
            item =>
              `<tr><td>${escapeText(exercises[item.exercise]?.name || 'Practice')}<small>${item.duration}s${item.phase ? ' · ' + escapeText(item.phase) : ''}${item.scoringVersion === 3 ? '' : ' · earlier scoring'}</small></td><td>${escapeText(textLabels[item.textKind || item.content] || 'Earlier profile')}${item.exercise === 'patterns' ? ' · drill' : ''}</td><td><strong>${formatSpeed(item.netWpm)}</strong></td><td class="${item.accuracy >= 98 ? 'clean-score' : ''}">${item.accuracy.toFixed(2)}%</td><td>${new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</td></tr>`
          )
          .join('')
      : '<tr><td colspan="5" class="empty-history">Your first completed practice will appear here.</td></tr>';
  }
  function acceptInputValue(nextValue, at) {
    if (!active || session.state === 'complete') return;
    const wasReady = session.state === 'ready';
    session.input(nextValue, at);
    input.value = session.value;
    if (wasReady && session.state === 'running')
      timer = setInterval(() => {
        if (session.tick() === 'complete') finishRound();
        else renderMetrics();
      }, 100);
    if (session.state === 'complete') {
      finishRound();
      return;
    }
    renderText();
    renderMetrics();
    $('#perf-hint').textContent = session.alignment.edits.length
      ? `${session.alignment.edits.length} edit${session.alignment.edits.length === 1 ? '' : 's'} · Backspace to correct`
      : 'Keep a steady rhythm · Backspace corrects';
  }
  input.addEventListener('input', event => acceptInputValue(input.value, session.eventTime(event)));
  input.addEventListener('keydown', event => {
    session.keyEvent(event, 'down');
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        selectExercise(exercise, true);
      }
      return;
    }
    if (
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Delete'].includes(
        event.key
      )
    ) {
      event.preventDefault();
      return;
    }
    if (
      emulateLayout &&
      profile().layout !== 'qwerty' &&
      !event.isComposing &&
      active &&
      session.state !== 'complete'
    ) {
      const mapped = emulateKeyEvent(event, profile().layout);
      if (mapped) {
        event.preventDefault();
        acceptInputValue(input.value + mapped, session.eventTime(event));
      }
    }
  });
  input.addEventListener('keyup', event => session.keyEvent(event, 'up'));
  for (const eventName of ['paste', 'drop'])
    input.addEventListener(eventName, event => event.preventDefault());
  input.addEventListener('click', () =>
    input.setSelectionRange(input.value.length, input.value.length)
  );
  $('#perf-emulate').addEventListener('change', event => {
    emulateLayout = Boolean(event.target.checked);
    try {
      localStorage.setItem(EMULATE_STORAGE, emulateLayout ? '1' : '0');
    } catch {
      /* storage unavailable or full: keep running with in-memory state */
    }
  });
  $('#perf-recommend-start').addEventListener('click', () => {
    const next = recommendation();
    if (next.stop) {
      learner().sessionStartedAt = Date.now();
      selectExercise('baseline', true);
      persist();
      onRouteChange({ exercise: 'baseline', layout: profile().layout });
    } else if (next.continueDrill) $('#perf-next').click();
    else {
      selectExercise(next.exercise, true);
      onRouteChange({ exercise: next.exercise, layout: profile().layout });
    }
  });
  $('#perf-pacer-toggle').addEventListener('change', updatePacer);
  root.querySelectorAll('[data-exercise]').forEach(button =>
    button.addEventListener('click', () => {
      selectExercise(button.dataset.exercise, true);
      onRouteChange({ exercise: button.dataset.exercise, layout: profile().layout });
    })
  );
  $('#perf-content').addEventListener('change', async event => {
    const requested = event.target.value,
      request = ++contextRequest;
    stop();
    try {
      if (requested === 'literary') {
        input.disabled = true;
        $('#perf-hint').textContent = 'LOADING LITERARY TEXT';
        await loadLiterature();
      }
      if (request !== contextRequest) return;
      kind = requested;
      setContext();
      renderInsights();
      selectExercise(exercise);
      persist();
    } catch (error) {
      $('#perf-hint').textContent = error.message;
      $('#perf-content').value = kind;
      selectExercise(exercise);
    }
  });
  $('#perf-restart').addEventListener('click', () => selectExercise(exercise, true));
  $('#perf-repeat').addEventListener('click', () => selectExercise(exercise, true));
  $('#perf-next').addEventListener('click', () => {
    if (interrupted) {
      selectExercise(exercise, true);
      return;
    }
    if (round + 1 < exercises[exercise].rounds) {
      round++;
      newRound();
      input.focus({ preventScroll: true });
    } else {
      const nxt = nextExercise();
      selectExercise(nxt, true);
      onRouteChange({ exercise: nxt, layout: profile().layout });
    }
  });
  $('#perf-guide-btn').addEventListener('click', () => {
    $('#perf-guide').open = !$('#perf-guide').open;
  });
  $('#perf-guide').addEventListener('toggle', () => {
    syncGuideUi();
    renderText();
  });
  $('#perf-reset-data').addEventListener('click', () => {
    if (
      !window.confirm(
        'Clear this browser’s performance records and transition measurements? Foundation progress is kept.'
      )
    )
      return;
    saved = defaultPerformanceState();
    profileId = 'default';
    kind = 'prose';
    level = 'standard';
    setContext();
    persist();
    renderInsights();
    selectExercise('baseline');
    onRouteChange({ exercise: 'baseline', layout: 'qwerty' });
  });
  $('#perf-copy-card').addEventListener('click', async () => {
    if (!lastShareSpec) return;
    const filename = `200wpm-${exercise}-${lastShareSpec.day}.png`;
    const blob = await buildPerfCardBlob();
    const outcome = await copyCardImage(blob, filename);
    $('#perf-share-status').textContent =
      outcome === 'copied'
        ? 'Card copied — paste into Discord, X, or chat.'
        : outcome === 'downloaded'
          ? 'Card saved as PNG.'
          : 'Could not generate card.';
  });
  $('#perf-save-card').addEventListener('click', async () => {
    if (!lastShareSpec) return;
    const filename = `200wpm-${exercise}-${lastShareSpec.day}.png`;
    const blob = await buildPerfCardBlob();
    $('#perf-share-status').textContent = downloadCardImage(blob, filename)
      ? 'PNG saved.'
      : 'Could not generate card.';
  });
  $('#perf-post-share').addEventListener('click', async () => {
    if (!lastShareSpec) return;
    const filename = `200wpm-${exercise}-${lastShareSpec.day}.png`;
    const blob = await buildPerfCardBlob();
    const outcome = await shareAccomplishment({
      title: lastShareSpec.payload.title,
      text: lastShareSpec.payload.text,
      url: window.location.href,
      blob,
      filename
    });
    if (outcome === 'shared') $('#perf-share-status').textContent = 'Shared.';
  });
  $('#perf-copy-text').addEventListener('click', async () => {
    if (!lastShareSpec) return;
    try {
      await navigator.clipboard.writeText(lastShareSpec.payload.text);
      $('#perf-share-status').textContent = 'Result copied.';
    } catch {
      $('#perf-share-status').textContent = 'Clipboard unavailable. Use Save PNG instead.';
    }
  });
  function renderSkills() {
    const rows = learnerOverview(learner());
    $('#perf-skills').innerHTML = rows.length
      ? rows
          .map(
            item =>
              `<div class="skill-row"><strong>${escapeText(item.pattern)}</strong><span>${escapeText(item.state.replaceAll('-', ' '))}</span><small>${item.state === 'review-due' ? 'Review due' : `Review ${new Date(item.nextReview).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}</small></div>`
          )
          .join('')
      : '<p>Complete targeted practice to start tracking delayed reviews. Immediate repetitions do not count as retained skills.</p>';
  }
  $('#perf-placement').addEventListener('click', onFoundations);
  $('#perf-profile').addEventListener('change', event => {
    profileId = event.target.value;
    setContext();
    renderInsights();
    selectExercise(exercise);
    persist();
    onRouteChange({ exercise, layout: profile().layout });
  });
  $('#perf-layout').addEventListener('change', event => {
    profile().layout = event.target.value;
    setContext();
    renderInsights();
    selectExercise(exercise);
    persist();
    onRouteChange({ exercise, layout: profile().layout });
  });
  $('#perf-level').addEventListener('change', event => {
    level = event.target.value;
    setContext();
    renderInsights();
    selectExercise(exercise);
    persist();
  });
  $('#perf-add-profile').addEventListener('click', () => {
    const name = window.prompt('Name this keyboard (for example, Laptop or Desk keyboard):');
    if (!name?.trim()) return;
    const clean = [...name.trim()]
      .filter(ch => ch.codePointAt(0) >= 0x20 && ch !== '<' && ch !== '>')
      .join('')
      .slice(0, 40);
    if (!clean) return;
    const id = crypto.randomUUID();
    saved.profiles.push({ id, name: clean, layout: 'qwerty' });
    profileId = id;
    setContext();
    renderInsights();
    selectExercise('baseline');
    persist();
  });
  $('#perf-export').addEventListener('click', async () => {
    try {
      persist();
      const text = await exportProgress(),
        url = URL.createObjectURL(new Blob([text], { type: 'application/json' })),
        link = document.createElement('a');
      link.href = url;
      link.download = `200-wpm-progress-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('#perf-save-status').textContent = 'Backup downloaded.';
    } catch (error) {
      $('#perf-save-status').textContent = error.message;
    }
  });
  $('#perf-import').addEventListener('click', () => $('#perf-import-file').click());
  $('#perf-import-file').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (
        !window.confirm(
          'Replace this browser’s progress with this backup? Download a backup first if you want to keep your current progress.'
        )
      )
        return;
      await importProgress(await file.text());
      window.location.reload();
    } catch (error) {
      $('#perf-save-status').textContent = error.message;
    }
    event.target.value = '';
  });
  document.addEventListener('keydown', event => {
    if (!active || event.target.closest?.('dialog')) return;
    if (consoleEl.classList.contains('perf-finished')) {
      if (
        (performance.now() - resultShownAt < 650 && (event.key === ' ' || event.key === 'Enter')) ||
        (event.key === ' ' && !event.target.closest?.('button,a,input,select,textarea,summary'))
      ) {
        event.preventDefault();
      }
      return;
    }
    if (
      event.target === input ||
      session.state === 'complete' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    if (
      event.key.length === 1 &&
      !['BUTTON', 'A', 'SELECT', 'INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
    ) {
      input.focus({ preventScroll: true });
      if (emulateLayout && profile().layout !== 'qwerty' && !event.isComposing) {
        const mapped = emulateKeyEvent(event, profile().layout);
        if (mapped) {
          event.preventDefault();
          acceptInputValue(input.value + mapped, session.eventTime(event));
        }
      }
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (active && document.hidden && session.state === 'running') {
      if (session.tick() === 'complete') {
        finishRound();
        return;
      }
      stop();
      session.finishedAt = session.now();
      input.disabled = true;
      consoleEl.classList.add('perf-finished');
      resultShownAt = performance.now();
      $('#perf-hint').textContent = 'ROUND INTERRUPTED · NOT SAVED';
      $('#perf-result').hidden = false;
      $('#perf-share-bar').hidden = true;
      $('#perf-repeat').hidden = true;
      $('#perf-result-title').textContent = 'Restart when you’re ready.';
      $('#perf-result-score').textContent = '';
      $('#perf-result-copy').textContent =
        'Leaving the tab interrupted this round. It was not recorded; restart for a consistent timed result.';
      $('#perf-series').innerHTML = '';
      $('#perf-round-results').innerHTML = '';
      $('#perf-next').textContent = 'RESTART THIS EXERCISE ↻';
      interrupted = true;
      lastSummary = null;
      onKey(null);
    }
  });
  setContext();
  renderInsights();
  selectExercise(exercise);
  return {
    startTransition(pattern) {
      selectExercise('patterns', true, pattern);
      onRouteChange({ exercise: 'patterns', layout: profile().layout });
    },
    applyRoute({ exercise: nextExerciseKey, layout: nextLayout } = {}) {
      let changed = false;
      if (nextLayout && layouts[nextLayout] && profile().layout !== nextLayout) {
        profile().layout = nextLayout;
        setContext();
        renderInsights();
        persist();
        changed = true;
      }
      const targetEx = nextExerciseKey && exercises[nextExerciseKey] ? nextExerciseKey : exercise;
      if (changed || targetEx !== exercise) {
        selectExercise(targetEx);
      }
    },
    activate() {
      active = true;
      if (Date.now() - (learner().sessionStartedAt || 0) > 30 * 60000)
        learner().sessionStartedAt = Date.now();
      syncEmulateUi();
      onLayout(profile().layout);
      selectExercise(exercise);
      if ($('#perf-guide').open) syncGuideUi();
    },
    deactivate() {
      active = false;
      stop();
      onGuide(false);
      onKey(null);
    },
    get active() {
      return active;
    }
  };
}
