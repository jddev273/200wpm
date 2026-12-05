// test-lab.js — DOM shell for the standalone typing test lab.
//
// Owns the lab's setup UI, passage rendering, keymap heat display and
// result views. All run state and scoring live in test-lab-engine.js
// (LabRun); this file only wires that engine to the page.
import './static-plus.css';
import { mountQuoteLibrary } from './quote-library.js';
import { showTestInsights } from './test-insights.js';
import './test-insights.css';
import { paintTestPassage, mountTestFlowControls } from './test-passage-flow.js';
import './test-flow.css';
import {
  LabRun,
  codeLanguages,
  fallbackQuote,
  labConfig,
  labDefaults,
  labIdentity,
  labText,
  modes
} from './test-lab-engine.js';

import { loadLiterature } from './performance/content.js';
import { lowerMedian } from './util.js';

const storageKey = '200wpm-test-lab-v1';
const historyLimit = 1200;
const modeNames = {
  time: 'Timed',
  words: 'Words',
  quote: 'Quotes',
  custom: 'Custom',
  code: 'Code',
  numbers: 'Numbers',
  zen: 'Zen'
};
const labels = {
  en: 'English',
  fr: 'French',
  es: 'Spanish',
  de: 'German',
  pt: 'Portuguese',
  it: 'Italian'
};
const numeric = (value, max) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
function safeHistory(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      row =>
        row &&
        modes.includes(row.mode) &&
        typeof row.date === 'string' &&
        Number.isFinite(Date.parse(row.date)) &&
        typeof row.key === 'string' &&
        row.key.length < 220 &&
        numeric(row.wpm, 5000) &&
        numeric(row.raw, 5000) &&
        numeric(row.accuracy, 100) &&
        numeric(row.seconds, 86400) &&
        numeric(row.errors, 1000000) &&
        typeof row.reason === 'string'
    )
    .map(({ mode, date, key, wpm, raw, accuracy, seconds, errors, reason, tag }) => ({
      mode,
      date,
      key,
      wpm,
      raw,
      accuracy,
      seconds,
      errors,
      reason: reason.slice(0, 16),
      tag: typeof tag === 'string' ? tag.slice(0, 32) : ''
    }))
    .slice(-historyLimit);
}
const options = (values, display = value => value) =>
  values.map(value => '<option value="' + value + '">' + display(value) + '</option>').join('');
function optionLabels(items) {
  return Object.entries(items)
    .map(([key, value]) => '<option value="' + key + '">' + value + '</option>')
    .join('');
}

export function initTestLab(
  root,
  {
    onPractice = () => {
      /* default: no practice callback */
    },
    initialConfig = null,
    onConfigChange = () => {
      /* default: no config-change callback */
    }
  } = {}
) {
  const $ = id => root.querySelector('#lab-' + id);
  root.innerHTML = `
  <header class="lab-heading"><h1 id="lab-title">Typing test</h1><p id="lab-subtitle" class="lab-subtitle" hidden></p></header>
  <div class="lab-body" data-theme="paper">
   <div class="lab-bar"><div class="lab-modes" role="group" aria-label="Test mode">${Object.entries(
     modeNames
   )
     .map(([id, name]) => `<button type="button" data-lab-mode="${id}">${name}</button>`)
     .join(
       ''
     )}</div><div class="lab-top-actions"><button type="button" id="lab-command-button" title="Esc">Commands</button><button type="button" id="lab-settings-button" aria-expanded="false" aria-controls="lab-settings">Settings</button></div></div>
   <div class="lab-options" id="lab-options">
    <div class="lab-presets" role="group" aria-label="Common test durations" data-modes="time">${[15, 30, 60, 120].map(seconds => `<button type="button" data-lab-seconds="${seconds}">${seconds}s</button>`).join('')}</div>
    <label data-modes="time">Seconds <input data-setting="seconds" type="number" inputmode="numeric" min="5" max="600" list="lab-times"><datalist id="lab-times"><option>15</option><option>30</option><option>60</option><option>120</option></datalist></label>
    <label data-modes="words numbers">Items <input data-setting="count" type="number" min="5" max="500" list="lab-counts"><datalist id="lab-counts"><option>10</option><option>25</option><option>50</option><option>100</option></datalist></label>
    <label data-modes="time words">Language <select data-setting="language">${optionLabels(labels)}</select></label>
    <label id="lab-word-set" data-modes="time words">Word set <select data-setting="wordSet"><option value="common">Common words</option><option value="extended">Extended English</option><option value="literary200">Literary 200</option><option value="literary1000">Literary 1,000</option><option value="literary5000">Literary 5,000</option></select></label>
    <label data-modes="quote">Length <select data-setting="quoteSize"><option value="any">Any</option><option value="short">Short</option><option value="medium">Medium</option><option value="long">Long</option></select></label>
    <label data-modes="code">Language <select data-setting="code">${optionLabels(codeLanguages)}</select></label>
    <label data-modes="time words"><input type="checkbox" data-setting="punctuation"> Punctuation</label>
    <label data-modes="time words"><input type="checkbox" data-setting="digits"> Numbers</label>
   </div>
   <div class="lab-settings" id="lab-settings" hidden>
    <div class="lab-options">
     <label><input type="checkbox" data-setting="strictSpace"> Block early spaces</label><label><input type="checkbox" data-setting="wordLock"> Keep Backspace within the active word</label><label>Difficulty <select data-setting="difficulty">${optionLabels({ standard: 'Standard', stop: 'Stop on errors', expert: 'Fail on wrong word', master: 'Fail on wrong key' })}</select></label>
     <label>Theme <select data-setting="theme">${optionLabels({ paper: 'Paper', night: 'Night', ocean: 'Ocean', 'high-contrast': 'High contrast' })}</select></label>
     <label>Caret <select data-setting="caret">${optionLabels({ line: 'Line', block: 'Block', underline: 'Underline', none: 'Hidden' })}</select></label>
     <label>Font size <select data-setting="font">${options(['18', '22', '28', '34'], value => value + ' px')}</select></label>
     <label data-modes="time words numbers">Modifier <select data-setting="style">${optionLabels({ standard: 'None', blind: 'Hide live errors', reverse: 'Reversed words', 'no-space': 'No spaces' })}</select></label>
     <label>Pace (WPM) <input type="number" data-setting="pace" min="0" max="350"></label>
     <label>Minimum WPM <input type="number" data-setting="minWpm" min="0" max="350"></label>
     <label>Minimum accuracy % <input type="number" data-setting="minAccuracy" min="0" max="100"></label>
     <label><input type="checkbox" data-setting="sound"> Key sounds</label>
    <label>Sound profile <select data-setting="soundStyle">${optionLabels({ tactile: 'Tactile', click: 'Clicky', soft: 'Soft' })}</select></label>
     <label><input type="checkbox" data-setting="focus"> Focus mode</label>
     <label><input type="checkbox" data-setting="hideStats"> Hide live stats</label>
     <label>Session tag <input maxlength="32" data-setting="tag" placeholder="Optional"></label>
    </div>
    <div class="lab-tools"><label>Preset <select id="lab-presets"><option value="">Select preset</option></select></label><input id="lab-preset-name" aria-label="Preset name" maxlength="28" placeholder="Preset name"><button type="button" id="lab-save-preset">Save preset</button><button type="button" id="lab-share">Copy test setup</button><button type="button" id="lab-defaults">Reset settings</button></div>
   </div>
   <label class="lab-custom" data-modes="custom">Your passage <textarea id="lab-custom" data-setting="custom" rows="3" maxlength="12000" placeholder="Paste or write your passage here"></textarea></label>
   <div id="lab-live" class="lab-live" aria-label="Live typing statistics"><span id="lab-clock"></span><span id="lab-wpm">— WPM</span><span id="lab-accuracy">— accuracy</span><span id="lab-pace"></span></div>
   <div class="lab-ribbon" id="lab-ribbon" aria-hidden="true"><i></i></div>
   <div class="lab-type" id="lab-type"><p id="lab-readable" hidden class="daily-sr"></p><div id="lab-prompt" aria-hidden="true"></div><textarea id="lab-input" rows="3" aria-label="Typing test input" aria-describedby="lab-readable" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
   <div class="typing-focus-cue"><button type="button" data-focus-typing="lab-input" aria-controls="lab-input">Click or tap to type</button><span class="typing-active">Typing active</span></div>
   <p id="lab-source" class="lab-source" hidden></p><div class="lab-bar lab-bottom"><span id="lab-hint" role="status"></span><div class="lab-tools"><button type="button" id="lab-retry">Retry text</button><button type="button" id="lab-next">New test</button><button type="button" id="lab-end" hidden>Finish</button></div></div>
   <div class="lab-result" id="lab-result" tabindex="-1" hidden>
    <div class="lab-result-head">
     <div class="lab-result-stage">
      <div class="lab-hero-stats">
       <h2 id="lab-result-title">Test complete</h2>
       <div class="lab-hero-pair">
        <div class="lab-hero-metric"><span>wpm</span><strong id="lab-hero-wpm">0</strong></div>
        <div class="lab-hero-metric"><span>acc</span><strong id="lab-hero-acc">100%</strong></div>
       </div>
       <p id="lab-score" class="lab-sr-summary"></p>
       <p id="lab-detail" class="lab-detail-note"></p>
      </div>
      <div class="lab-chart-panel">
       <div class="lab-chart-bar"><span id="lab-chart-readout" class="lab-chart-readout">Net WPM · Dashed: raw · Dotted: burst · ×: errors</span></div>
       <div id="lab-chart" class="lab-chart" aria-label="Test speed by second"></div>
      </div>
     </div>
    </div>
    <dl id="lab-stat-grid" class="lab-stat-grid" aria-label="Detailed typing statistics"></dl>
    <div class="lab-result-actions">
     <div class="lab-result-nav">
      <button id="lab-result-next" class="lab-primary-btn" type="button">Next test</button>
      <button id="lab-result-retry" type="button">Repeat text</button>
      <button id="lab-missed" type="button" hidden>Practice missed words</button>
     </div>
     <div id="lab-share-slot" class="lab-share-slot"></div>
    </div>
    <div class="lab-coach" id="lab-coach" hidden><p id="lab-coach-copy"></p><button id="lab-train" type="button">Train this transition</button></div>
    <details id="lab-keys" class="lab-keys" hidden><summary>Key timing &amp; mistakes heatmap</summary><p>Median time from the previous clean key. Select a key for its sample count.</p><div id="lab-keymap"></div><p id="lab-key-info" aria-live="polite"></p></details>
   </div>
  </div>
  <dialog id="lab-command" class="lab-command" aria-labelledby="lab-command-title">
   <form method="dialog"><h2 id="lab-command-title">Typing commands</h2><button aria-label="Close commands">×</button></form>
   <label for="lab-command-search">Search commands</label><input id="lab-command-search" type="search" autocomplete="off">
   <div id="lab-command-list"></div>
  </dialog>
  <details class="lab-history"><summary>Test history <span id="lab-total"></span></summary><div class="lab-tools"><label>Filter <select id="lab-history-filter"><option value="">All formats</option>${optionLabels(modeNames)}</select></label><button id="lab-export" type="button">Export JSON</button><button id="lab-csv" type="button">Export CSV</button><button id="lab-import" type="button">Import backup</button><input id="lab-file" type="file" accept=".json,application/json" hidden></div>
   <div class="lab-table"><table><thead><tr><th>When</th><th>Test</th><th>WPM</th><th>Accuracy</th><th>Tag</th></tr></thead><tbody id="lab-history"></tbody></table></div>
  </details>`;
  mountTestFlowControls(root);
  mountQuoteLibrary(root, (text, source) => {
    quoteSource = source;
    run = new LabRun(config, text);
    fresh(true, true);
  });
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    /* storage unavailable or corrupt: use the in-memory default for this key */
  }
  const needsFocusUpgrade = Boolean(saved.config && !saved.focusVersion);
  const restoredConfig = saved.config
    ? needsFocusUpgrade
      ? { ...saved.config, focus: true }
      : saved.config
    : null;
  let config = labConfig(
      initialConfig ? { ...(restoredConfig || {}), ...initialConfig } : restoredConfig
    ),
    history = safeHistory(saved.history),
    presets = readPresets(saved.presets);
  let run,
    active = false,
    interval = null,
    audio,
    missedWords = [],
    quoteSource = '',
    sequence = 0,
    resultShownAt = 0,
    lastPointer = null;
  let focusPattern = null;
  const dialog = $('command'),
    search = $('command-search');
  const soundBuffers = new Map();
  const coarsePointer = () => window.matchMedia?.('(pointer: coarse)').matches;
  const settingsOpen = open => {
    settings.hidden = !open;
    $('settings-button').setAttribute('aria-expanded', String(open));
  };
  const toggled = (key, value) => {
    config = labConfig({ ...config, [key]: value });
    persist();
    fresh(true);
    if (['mode', 'seconds', 'language', 'code'].includes(key)) onConfigChange(config);
  };
  const input = $('input'),
    body = root.querySelector('.lab-body'),
    settings = $('settings');
  const settingInputs = [...root.querySelectorAll('[data-setting]')];
  function readPresets(value) {
    const out = Object.create(null);
    if (value && typeof value === 'object')
      for (const [name, cfg] of Object.entries(value).slice(0, 12)) {
        if (name.trim() && name.length <= 28 && cfg && typeof cfg === 'object')
          out[name] = labConfig(cfg);
      }
    return out;
  }
  function persist() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ config, history, presets, focusVersion: 1 })
      );
    } catch {
      $('hint').textContent =
        'Browser storage is full or unavailable. Export a backup to keep your tests.';
    }
  }
  if (needsFocusUpgrade) persist();
  function openSetup() {
    const url = new URL(window.location.href),
      shared = url.searchParams.get('test');
    if (!shared || shared.length > 22000) return;
    try {
      config = labConfig(JSON.parse(shared));
    } catch {
      /* a malformed shared-test link is ignored: the lab keeps its current configuration */
    }
  }
  function sync() {
    body.dataset.theme = config.theme;
    body.dataset.caret = config.caret;
    body.dataset.mode = config.mode;
    body.style.setProperty('--lab-font', config.font + 'px');
    root
      .querySelectorAll('[data-lab-mode]')
      .forEach(button =>
        button.setAttribute('aria-pressed', String(button.dataset.labMode === config.mode))
      );
    root
      .querySelectorAll('[data-lab-seconds]')
      .forEach(button =>
        button.setAttribute(
          'aria-pressed',
          String(config.seconds === Number(button.dataset.labSeconds))
        )
      );
    root
      .querySelectorAll('[data-modes]')
      .forEach(el => (el.hidden = !el.dataset.modes.split(' ').includes(config.mode)));
    for (const el of settingInputs) {
      const value = config[el.dataset.setting];
      if (el.type === 'checkbox') el.checked = value;
      else if (el.value !== String(value)) el.value = value;
    }
    $('word-set').hidden = $('word-set').hidden || config.language !== 'en';
    $('input').lang = config.mode === 'words' || config.mode === 'time' ? config.language : 'en';
    $('end').hidden = config.mode !== 'zen';
  }
  function fresh(focus = false, same = false) {
    const request = ++sequence;
    clearInterval(interval);
    interval = null;
    const fallback = config.mode === 'quote' && !same ? fallbackQuote(config.quoteSize) : null;
    const text = same && run ? run.text : (fallback?.text ?? labText(config));
    if (!same) quoteSource = fallback?.source ?? '';
    run = new LabRun(config, text, config.mode === 'time' ? () => labText(config) : null);
    input.disabled = config.mode === 'custom' && !text;
    input.value = '';
    $('result').hidden = true;
    body.classList.remove('lab-running', 'lab-finished');
    document.body.classList.remove('typing-focus', 'typing-focus-peek');
    lastPointer = null;
    $('hint').textContent = input.disabled
      ? 'Enter a passage to begin.'
      : config.mode === 'code'
        ? 'Use spaces for indentation and Enter for a new line.'
        : config.mode === 'zen'
          ? 'Free typing · Finish when ready'
          : 'Start typing · Esc commands · Alt+N new text';
    sync();
    paint();
    showQuoteSource();
    if (focus && !input.disabled) input.focus({ preventScroll: true });
    if (config.mode === 'quote' && !same)
      loadLiterature()
        .then(({ practice }) => {
          if (request !== sequence || run.start !== null) return;
          const size = config.quoteSize,
            bounds = { any: [70, 420], short: [50, 150], medium: [151, 275], long: [276, 650] }[
              size
            ];
          const pool = practice.filter(
            ({ text }) => text.length >= bounds[0] && text.length <= bounds[1]
          );
          if (!pool.length) return;
          const quote = pool[Math.floor(Math.random() * pool.length)];
          run = new LabRun(config, quote.text.trim());
          quoteSource = quote.source;
          paint();
          showQuoteSource();
        })
        .catch(() => {
          /* a failed literature fetch keeps the built-in passages */
        });
  }
  function showQuoteSource() {
    const source = $('source');
    const names = {
      original: 'Original passage · 200 WPM',
      alice: 'Lewis Carroll · Alice’s Adventures in Wonderland',
      sherlock: 'Arthur Conan Doyle · The Adventures of Sherlock Holmes',
      pride: 'Jane Austen · Pride and Prejudice'
    };
    source.hidden = config.mode !== 'quote' || !quoteSource;
    source.textContent = names[quoteSource] ?? 'Public-domain literature';
  }
  function paint() {
    const now = performance.now(),
      score = run.measure(now),
      running = run.start !== null && run.end === null;
    body.classList.toggle('lab-running', running && config.focus);
    document.body.classList.toggle('typing-focus', active && running && config.focus);
    $('live').hidden = config.mode === 'zen' || (config.hideStats && run.end === null);
    $('clock').textContent = run.timed
      ? Math.max(0, Math.ceil(config.seconds - score.seconds)) + 's'
      : score.seconds.toFixed(1) + 's';
    $('wpm').textContent = (score.seconds >= 1 || run.end !== null ? score.wpm : '—') + ' WPM';
    $('accuracy').textContent = (run.attempts ? score.accuracy + '%' : '—') + ' accuracy';
    const expected = Math.floor((score.seconds * config.pace) / 12);
    const gap = score.correct - expected;
    $('pace').textContent = config.pace
      ? run.start === null
        ? 'Pace ' + config.pace + ' WPM'
        : (gap >= 0 ? '+' : '') + gap + ' chars vs ' + config.pace + ' WPM'
      : '';
    const completion = run.timed
      ? score.seconds / config.seconds
      : run.typed.length / Math.max(1, run.target.length);
    $('ribbon').firstElementChild.style.transform = 'scaleX(' + Math.min(1, completion) + ')';
    paintTestPassage(
      $('prompt'),
      $('readable'),
      run,
      config,
      config.pace && running ? expected : -1
    );
  }

  function beeper(correct) {
    const shared = document.documentElement.dataset.promptSound;
    if (shared === 'off' || (shared !== 'on' && !config.sound)) return;
    try {
      audio ??= new AudioContext({ latencyHint: 'interactive' });
      const style = correct ? config.soundStyle : 'error';
      let sample = soundBuffers.get(style);
      if (!sample) {
        const [frequency, noise, duration] = {
          tactile: [410, 0.7, 0.038],
          click: [1150, 0.8, 0.023],
          soft: [220, 0.22, 0.048],
          error: [135, 0.08, 0.055]
        }[style];
        sample = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
        const data = sample.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          const t = i / audio.sampleRate;
          const tap = Math.sin(2 * Math.PI * frequency * t) * (1 - noise);
          const impact = (Math.random() * 2 - 1) * noise * Math.exp(-t * 160);
          data[i] =
            0.14 * (tap + impact) * Math.exp(-t / (duration * 0.16)) * (1 - i / data.length);
        }
        soundBuffers.set(style, sample);
      }
      const source = audio.createBufferSource();
      source.buffer = sample;
      source.connect(audio.destination);
      source.start();
    } catch {
      /* audio is decorative: a failed tone must never interrupt typing */
    }
  }
  function renderKeymap() {
    const panel = $('keys');
    panel.hidden = !run.keyEvidence.size;
    panel.open = false;
    $('key-info').textContent = '';
    const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
    $('keymap').replaceChildren(
      ...rows.map(row => {
        const container = document.createElement('div');
        for (const char of row) {
          const button = document.createElement('button');
          button.type = 'button';
          const evidence = run.keyEvidence.get(char);
          button.textContent = char.toUpperCase();
          if (!evidence) button.disabled = true;
          else {
            const { samples, attempts, errors } = evidence;
            const median = samples.length >= 3 ? Math.round(lowerMedian(samples)) : null;
            const description = `${char.toUpperCase()} · ${median === null ? 'not enough clean timings' : median + ' ms median'} · ${samples.length} clean timings · ${errors} of ${attempts} attempts missed`;
            if (median !== null)
              button.style.setProperty('--key-heat', Math.min(0.72, median / 850));
            button.title = description;
            button.setAttribute('aria-label', description);
            button.addEventListener('click', () => ($('key-info').textContent = description));
          }
          container.append(button);
        }
        return container;
      })
    );
  }
  function testTypeSummary() {
    const main =
      config.mode === 'time'
        ? 'timed ' + config.seconds + 's'
        : config.mode === 'words'
          ? config.count + ' words'
          : config.mode === 'numbers'
            ? config.count + ' numbers'
            : config.mode === 'code'
              ? codeLanguages[config.code]
              : modeNames[config.mode].toLowerCase();
    const subParts = [];
    if (config.mode === 'time' || config.mode === 'words')
      subParts.push((labels[config.language] ?? config.language).toLowerCase());
    if (config.mode === 'time' || config.mode === 'words') {
      if (config.wordSet === 'extended') subParts.push('extended');
      else if (config.wordSet.startsWith('literary'))
        subParts.push(config.wordSet.replace('literary', 'lit '));
    }
    if (config.punctuation) subParts.push('punctuation');
    if (config.digits) subParts.push('numbers');
    if (config.difficulty !== 'standard') subParts.push(config.difficulty);
    if (config.style !== 'standard') subParts.push(config.style);
    return { main, sub: subParts.join(' · ') || 'standard' };
  }
  function renderTimeline(result) {
    const host = $('chart'),
      readout = $('chart-readout'),
      svgNS = 'http://www.w3.org/2000/svg';
    const defaultLegend =
      'Net WPM (solid) · Raw WPM (dashed) · Burst (dotted) · Errors (×) — hover to inspect';
    readout.textContent = defaultLegend;
    const readings = run.series.filter(point => point.at < result.seconds);
    const lastSample = readings.at(-1);
    const tailErrors = Math.max(0, result.errors - (lastSample?.errors ?? 0));
    const points = [
      ...readings,
      {
        at: Number(result.seconds.toFixed(1)),
        wpm: result.wpm,
        raw: result.raw,
        burst: lastSample?.burst ?? result.raw,
        errors: result.errors,
        deltaErrors: tailErrors
      }
    ];
    if (points.length === 1)
      points.unshift({
        at: 0,
        wpm: result.wpm,
        raw: result.raw,
        burst: result.raw,
        errors: 0,
        deltaErrors: 0
      });
    const duration = Math.max(1, result.seconds);
    const peak = Math.max(
      20,
      ...points.map(point => Math.max(point.raw, point.wpm, point.burst ?? 0))
    );
    const niceStep = peak <= 40 ? 10 : peak <= 100 ? 20 : peak <= 200 ? 40 : 50;
    const yMax = Math.ceil(peak / niceStep) * niceStep;
    const padL = 40,
      padR = 14,
      padT = 14,
      padB = 26,
      W = 680,
      H = 200;
    const plotW = W - padL - padR,
      plotH = H - padT - padB;
    const x = time => padL + (Math.max(0, time) / duration) * plotW;
    const y = pace => padT + plotH - (Math.min(yMax, Math.max(0, pace)) / yMax) * plotH;
    const create = (tag, attributes, text) => {
      const node = document.createElementNS(svgNS, tag);
      for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const chart = create('svg', {
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': `Net, raw, and burst typing speed over ${result.seconds.toFixed(1)} seconds. Finished at ${result.wpm} net WPM, ${result.raw} raw WPM and ${result.errors} errors.`
    });
    // Horizontal gridlines & Y labels
    const steps = Math.max(2, Math.min(5, Math.round(yMax / niceStep)));
    for (let i = 0; i <= steps; i++) {
      const val = Math.round((yMax / steps) * i),
        yy = y(val);
      chart.append(
        create('line', {
          x1: padL,
          x2: W - padR,
          y1: yy,
          y2: yy,
          class: i === 0 ? 'lab-axis' : 'lab-grid'
        })
      );
      chart.append(
        create(
          'text',
          { x: padL - 8, y: yy + 4, 'text-anchor': 'end', class: 'lab-tick' },
          String(val)
        )
      );
    }
    // X-axis second ticks
    const tickCount = Math.min(6, Math.max(2, Math.round(duration / 5)));
    const seenTicks = new Set();
    for (let i = 0; i <= tickCount; i++) {
      const sec = i === tickCount ? duration : Math.round((duration / tickCount) * i);
      const label = i === tickCount ? duration.toFixed(duration < 10 ? 1 : 0) + 's' : sec + 's';
      if (seenTicks.has(label)) continue;
      seenTicks.add(label);
      chart.append(
        create(
          'text',
          {
            x: x(sec),
            y: H - 7,
            'text-anchor': i === 0 ? 'start' : i === tickCount ? 'end' : 'middle',
            class: 'lab-tick'
          },
          label
        )
      );
    }
    // Soft area under Net WPM curve
    const wpmCoords = points.map(point => [x(point.at), y(point.wpm)]);
    const areaPath =
      `M ${wpmCoords[0][0]},${padT + plotH} ` +
      wpmCoords.map(([px, py]) => `L ${px},${py}`).join(' ') +
      ` L ${wpmCoords.at(-1)[0]},${padT + plotH} Z`;
    chart.append(create('path', { d: areaPath, class: 'lab-area-wpm' }));
    // Burst, Raw, Net polylines
    for (const [key, cls] of [
      ['burst', 'lab-trace-burst'],
      ['raw', 'lab-trace-raw'],
      ['wpm', 'lab-trace-wpm']
    ]) {
      chart.append(
        create('polyline', {
          points: points.map(point => `${x(point.at)},${y(point[key] ?? point.wpm)}`).join(' '),
          class: cls
        })
      );
    }
    // Error × markers
    for (const point of points) {
      if (!point.deltaErrors) continue;
      const px = x(point.at),
        py = y(point.wpm);
      const mark = create('g', { class: 'lab-error-cross' });
      mark.append(create('line', { x1: px - 4, y1: py - 4, x2: px + 4, y2: py + 4 }));
      mark.append(create('line', { x1: px + 4, y1: py - 4, x2: px - 4, y2: py + 4 }));
      const title = create(
        'title',
        {},
        `${point.at}s · ${point.deltaErrors} error${point.deltaErrors === 1 ? '' : 's'}`
      );
      mark.append(title);
      chart.append(mark);
    }
    // Interactive hover crosshair & dots
    const guide = create('line', {
      x1: padL,
      x2: padL,
      y1: padT,
      y2: padT + plotH,
      class: 'lab-hover-guide',
      visibility: 'hidden'
    });
    const dotRaw = create('circle', {
      cx: padL,
      cy: padT,
      r: 3.5,
      class: 'lab-hover-raw',
      visibility: 'hidden'
    });
    const dotWpm = create('circle', {
      cx: padL,
      cy: padT,
      r: 4.5,
      class: 'lab-hover-wpm',
      visibility: 'hidden'
    });
    chart.append(guide, dotRaw, dotWpm);
    const inspect = clientX => {
      const rect = chart.getBoundingClientRect();
      if (!rect.width) return;
      const svgX = ((clientX - rect.left) / rect.width) * W;
      const targetTime = Math.max(0, Math.min(duration, ((svgX - padL) / plotW) * duration));
      let nearest = points[0],
        bestDist = Infinity;
      for (const point of points) {
        const dist = Math.abs(point.at - targetTime);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = point;
        }
      }
      const px = x(nearest.at);
      guide.setAttribute('x1', String(px));
      guide.setAttribute('x2', String(px));
      guide.setAttribute('visibility', 'visible');
      dotRaw.setAttribute('cx', String(px));
      dotRaw.setAttribute('cy', String(y(nearest.raw)));
      dotRaw.setAttribute('visibility', 'visible');
      dotWpm.setAttribute('cx', String(px));
      dotWpm.setAttribute('cy', String(y(nearest.wpm)));
      dotWpm.setAttribute('visibility', 'visible');
      readout.textContent =
        `${nearest.at}s · ${nearest.wpm} net WPM · ${nearest.raw} raw · ${nearest.burst ?? nearest.raw} burst` +
        (nearest.deltaErrors
          ? ` · ${nearest.deltaErrors} error${nearest.deltaErrors === 1 ? '' : 's'}`
          : '');
    };
    chart.addEventListener('pointermove', event => inspect(event.clientX));
    chart.addEventListener('pointerleave', () => {
      guide.setAttribute('visibility', 'hidden');
      dotRaw.setAttribute('visibility', 'hidden');
      dotWpm.setAttribute('visibility', 'hidden');
      readout.textContent = defaultLegend;
    });
    host.replaceChildren(chart);
    host.hidden = result.seconds < 1;
  }
  function renderStatGrid(result, consistency, best, isPB) {
    let uncorrected = 0;
    for (let i = 0; i < run.typed.length; i++)
      if (run.text && run.typed[i] !== run.target[i]) uncorrected++;
    const corrected = Math.max(0, result.errors - uncorrected);
    const untyped =
      config.mode === 'time' || config.mode === 'zen'
        ? 0
        : Math.max(0, run.target.length - run.typed.length);
    const { medianMs, peakWpm, slowestKey } = run.keystrokeStats();
    const typeInfo = testTypeSummary();
    const pbSub =
      best > 0
        ? isPB
          ? 'prev PB ' + best + ' WPM'
          : 'PB ' + best + ' WPM'
        : isPB
          ? 'first saved PB'
          : '';
    const charValue =
      untyped > 0
        ? `${result.correct}/${uncorrected}/${corrected}/${untyped}`
        : `${result.correct}/${uncorrected}/${corrected}`;
    const charSub = untyped > 0 ? 'correct / wrong / fixed / left' : 'correct / wrong / fixed';
    const tiles = [
      { label: 'test type', value: typeInfo.main, sub: typeInfo.sub },
      {
        label: 'raw',
        value: String(result.raw),
        sub: peakWpm > 0 ? 'peak ' + peakWpm + ' burst' : ''
      },
      {
        label: 'characters',
        value: charValue,
        sub: charSub,
        title: `${result.correct} correct, ${uncorrected} uncorrected wrong, ${corrected} corrected via Backspace${untyped ? ', ' + untyped + ' untyped' : ''}`
      },
      {
        label: 'consistency',
        value: consistency === null ? '—' : consistency + '%',
        sub:
          consistency === null
            ? 'needs 3s+ run'
            : consistency >= 90
              ? 'very steady'
              : consistency >= 78
                ? 'steady pace'
                : 'variable pace'
      },
      { label: 'time', value: result.seconds.toFixed(1) + 's', sub: pbSub },
      {
        label: 'keystroke',
        value: medianMs === null ? '—' : medianMs + ' ms',
        sub: slowestKey
          ? 'slowest: ' + slowestKey.char.toUpperCase() + ' (' + slowestKey.median + 'ms)'
          : 'clean key interval'
      }
    ];
    $('stat-grid').replaceChildren(
      ...tiles.map(({ label, value, sub, title }) => {
        const card = document.createElement('div');
        if (title) card.title = title;
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value;
        card.append(dt, dd);
        if (sub) {
          const small = document.createElement('span');
          small.textContent = sub;
          card.append(small);
        }
        return card;
      })
    );
  }
  function record() {
    clearInterval(interval);
    interval = null;
    input.disabled = true;
    const result = run.measure(performance.now());
    const consistency = run.consistency();
    const key = labIdentity(config, run.text);
    const best = history
      .filter(row => row.key === key && row.reason === 'complete')
      .reduce((wpm, row) => Math.max(wpm, row.wpm), 0);
    const qualifies = result.seconds >= 1.5 && result.wpm <= 5000 && result.raw <= 5000;
    const isPB = run.reason === 'complete' && qualifies && result.wpm > best && result.wpm > 0;
    if (qualifies) {
      history = [
        ...history,
        {
          ...result,
          key,
          mode: config.mode,
          date: new Date().toISOString(),
          tag: config.tag,
          reason: run.reason
        }
      ].slice(-historyLimit);
      persist();
    }
    paint();
    renderHistory();
    body.classList.remove('lab-running');
    body.classList.add('lab-finished');
    document.body.classList.remove('typing-focus', 'typing-focus-peek');
    resultShownAt = performance.now();
    $('result').hidden = false;
    showTestInsights($('result'), run, result, consistency, config, { isPB, previousBest: best });
    $('result-title').dataset.pb = isPB ? 'true' : 'false';
    $('result-title').textContent =
      run.reason === 'error'
        ? 'Test stopped on an error'
        : run.reason === 'goal'
          ? 'Minimum target missed'
          : isPB
            ? best > 0
              ? 'New personal best · +' + (result.wpm - best) + ' WPM'
              : 'New personal best'
            : 'Test complete';
    $('hero-wpm').textContent = String(result.wpm);
    $('hero-acc').textContent = result.accuracy + '%';
    $('score').textContent =
      result.wpm +
      ' WPM · ' +
      result.raw +
      ' raw · ' +
      result.accuracy +
      '% accuracy · ' +
      result.seconds.toFixed(1) +
      's' +
      (consistency === null ? '' : ' · ' + consistency + '% consistency');
    $('detail').textContent = qualifies
      ? 'Saved to browser history'
      : result.seconds < 1.5
        ? 'Runs shorter than 1.5s are excluded from history'
        : 'Result exceeds history range';
    renderStatGrid(result, consistency, best, isPB);
    renderKeymap();
    focusPattern = run.focusPattern();
    $('coach').hidden = !focusPattern;
    if (focusPattern)
      $('coach-copy').textContent =
        focusPattern.pattern.toUpperCase() +
        ' was slower in this run · ' +
        focusPattern.ms +
        ' ms per transition across ' +
        focusPattern.count +
        ' clean samples.';
    missedWords = [...run.missed];
    $('missed').hidden = !missedWords.length;
    renderTimeline(result);
    $('hint').textContent = 'Test finished.';
    $('result').focus({ preventScroll: true });
  }
  function pulse() {
    run.tick(performance.now());
    if (run.end !== null) record();
    else paint();
  }
  function acceptInput() {
    if (run.end !== null) return;
    document.body.classList.remove('typing-focus-peek');
    lastPointer = null;
    const before = run.hits,
      attemptsBefore = run.attempts;
    run.input(input.value, performance.now());
    const updated = run.typed.join('');
    if (input.value !== updated) input.value = updated;
    if (run.attempts > attemptsBefore) beeper(run.hits > before);
    if (run.end !== null) record();
    else {
      paint();
      if (run.start !== null && interval === null) interval = setInterval(pulse, 250);
    }
  }
  input.addEventListener('input', event => {
    if (!event.isComposing) acceptInput();
  });
  input.addEventListener('compositionend', acceptInput);
  for (const type of ['paste', 'drop'])
    input.addEventListener(type, event => event.preventDefault());
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Delete'].includes(
        event.key
      )
    )
      event.preventDefault();
  });
  function renderPresets() {
    const select = $('presets');
    select.replaceChildren(
      ...['', ...Object.keys(presets)].map(name => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name || 'Select preset';
        return option;
      })
    );
  }
  function renderHistory() {
    $('total').textContent = history.length + ' saved';
    const rows = history
      .filter(row => !$('history-filter').value || row.mode === $('history-filter').value)
      .slice(-60)
      .reverse();
    $('history').replaceChildren(
      ...rows.map(row => {
        const tr = document.createElement('tr');
        for (const cell of [
          new Date(row.date).toLocaleString(),
          modeNames[row.mode],
          row.wpm,
          row.accuracy + '%',
          row.tag
        ]) {
          const td = document.createElement('td');
          td.textContent = cell;
          tr.append(td);
        }
        return tr;
      })
    );
  }
  function change(event) {
    const el = event.target,
      key = el.dataset.setting;
    if (!key) return;
    config = labConfig({ ...config, [key]: el.type === 'checkbox' ? el.checked : el.value });
    const liveSettings = ['theme', 'caret', 'font', 'sound', 'focus', 'hideStats', 'tag'];
    if (liveSettings.includes(key)) {
      sync();
      paint();
    } else fresh();
    persist();
    if (['seconds', 'language', 'code'].includes(key)) onConfigChange(config);
  }
  root.addEventListener('change', change);
  $('custom').addEventListener('input', change);
  for (const button of root.querySelectorAll('[data-lab-mode]'))
    button.addEventListener('click', () => {
      config = labConfig({ ...config, mode: button.dataset.labMode });
      if (!['time', 'words', 'numbers'].includes(config.mode)) config.style = 'standard';
      persist();
      fresh(config.mode !== 'custom');
      if (config.mode === 'custom') $('custom').focus({ preventScroll: true });
      onConfigChange(config);
    });
  $('settings-button').addEventListener('click', () => settingsOpen(settings.hidden));
  for (const button of root.querySelectorAll('[data-lab-seconds]'))
    button.addEventListener('click', () => toggled('seconds', Number(button.dataset.labSeconds)));
  $('train').addEventListener('click', () => {
    if (focusPattern) onPractice(focusPattern.pattern);
  });
  $('retry').addEventListener('click', () => fresh(true, true));
  $('next').addEventListener('click', () => fresh(true));
  $('result-retry').addEventListener('click', () => fresh(true, true));
  $('result-next').addEventListener('click', () => fresh(true));
  $('end').addEventListener('click', () => {
    if (run.start !== null && run.end === null) {
      run.finish(performance.now());
      record();
    }
  });
  $('missed').addEventListener('click', () => {
    const text = Array.from(
      { length: Math.max(10, missedWords.length * 2) },
      (_, index) => missedWords[index % missedWords.length]
    ).join(' ');
    config = labConfig({ ...config, mode: 'custom', custom: text });
    persist();
    fresh(true);
  });
  $('defaults').addEventListener('click', () => {
    config = labConfig(labDefaults);
    persist();
    fresh();
  });
  $('presets').addEventListener('change', () => {
    if (presets[$('presets').value]) {
      config = labConfig(presets[$('presets').value]);
      persist();
      fresh();
    }
  });
  $('save-preset').addEventListener('click', () => {
    const name = $('preset-name').value.trim();
    if (!name) return;
    if (!presets[name] && Object.keys(presets).length >= 12) {
      $('hint').textContent =
        'The 12-preset limit is reached. Enter an existing name to update it.';
      return;
    }
    presets[name] = { ...config };
    persist();
    renderPresets();
    $('presets').value = name;
    $('hint').textContent = 'Preset saved.';
  });
  $('share').addEventListener('click', async () => {
    const link = new URL(window.location.href);
    link.hash = 'tests';
    link.searchParams.set('test', JSON.stringify({ ...config, custom: '', tag: '' }));
    try {
      await navigator.clipboard.writeText(link.href);
      $('hint').textContent =
        'Test settings link copied. Custom passages and tags stay on this device.';
    } catch {
      $('hint').textContent = 'Clipboard unavailable.';
    }
  });
  function download(data, type, extension) {
    const url = URL.createObjectURL(new Blob([data], { type })),
      link = document.createElement('a');
    link.href = url;
    link.download = '200wpm-test-lab.' + extension;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('export').addEventListener('click', () =>
    download(JSON.stringify({ config, history, presets }, null, 2), 'application/json', 'json')
  );
  $('csv').addEventListener('click', () => {
    const cell = value =>
      '"' +
      String(value)
        .replace(/^(?:\s*[=+\-@]|[\t\r\n])/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const lines = history.map(row =>
      [
        row.date,
        row.mode,
        row.wpm,
        row.raw,
        row.accuracy,
        row.seconds,
        row.errors,
        row.tag,
        row.reason
      ]
        .map(cell)
        .join(',')
    );
    download(
      ['Date,Mode,WPM,Raw WPM,Accuracy,Seconds,Errors,Tag,Status', ...lines].join('\r\n'),
      'text/csv;charset=utf-8',
      'csv'
    );
  });
  $('import').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2000000) throw Error('Backup exceeds the 2 MB limit.');
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data?.history)) throw Error('Choose a Test Lab JSON backup.');
      const records = new Map(
        [...history, ...safeHistory(data.history)].map(row => [row.date + '|' + row.key, row])
      );
      history = [...records.values()]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-historyLimit);
      presets = readPresets({ ...data.presets, ...presets });
      config = labConfig(data.config ?? config);
      persist();
      renderPresets();
      renderHistory();
      fresh();
      $('hint').textContent = 'Backup history and presets merged. Settings restored.';
    } catch (error) {
      $('hint').textContent = error.message;
    }
    event.target.value = '';
  });
  $('history-filter').addEventListener('change', renderHistory);
  const commands = [
    ['New text', () => fresh(true)],
    ['Retry same text', () => fresh(true, true)],
    ...[15, 30, 60, 120].map(seconds => [
      `Timed test · ${seconds} seconds`,
      () => {
        config = labConfig({ ...config, mode: 'time', seconds });
        persist();
        fresh(true);
        onConfigChange(config);
      }
    ]),
    ['Toggle punctuation', () => toggled('punctuation', !config.punctuation)],
    ['Toggle numbers', () => toggled('digits', !config.digits)],
    ['Toggle focus mode', () => toggled('focus', !config.focus)],
    [
      'Settings',
      () => {
        settingsOpen(true);
        $('settings').querySelector('select').focus();
      }
    ],
    ...Object.entries(modeNames).map(([id, name]) => [
      `${name} mode`,
      () => root.querySelector(`[data-lab-mode="${id}"]`).click()
    ])
  ];
  function renderCommands() {
    const query = search.value.trim().toLowerCase();
    const buttons = commands
      .filter(([label]) => label.toLowerCase().includes(query))
      .map(([label, execute]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', () => {
          dialog.close();
          execute();
        });
        return button;
      });
    $('command-list').replaceChildren(...buttons);
  }
  function openCommands() {
    if (dialog.open) return;
    search.value = '';
    renderCommands();
    dialog.showModal();
    search.focus();
  }
  $('command-button').addEventListener('click', openCommands);
  search.addEventListener('input', renderCommands);
  search.addEventListener('keydown', event => {
    const first = $('command-list').firstElementChild;
    if (!first || (event.key !== 'ArrowDown' && event.key !== 'Enter')) return;
    event.preventDefault();
    if (event.key === 'Enter') first.click();
    else first.focus();
  });
  document.addEventListener('keydown', event => {
    if (
      !active ||
      event.isComposing ||
      dialog.open ||
      event.defaultPrevented ||
      event.target.closest?.('dialog')
    )
      return;
    if (
      body.classList.contains('lab-finished') &&
      ((performance.now() - resultShownAt < 650 && (event.key === ' ' || event.key === 'Enter')) ||
        (event.key === ' ' && !event.target.closest?.('button,a,input,select,textarea,summary')))
    ) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      openCommands();
      return;
    }
    if (event.altKey && (event.key === 'Enter' || event.key.toLowerCase() === 'n')) {
      if (body.classList.contains('lab-finished') && performance.now() - resultShownAt < 500)
        return;
      event.preventDefault();
      fresh(true, event.key === 'Enter');
      return;
    }
    if (
      event.target === document.body &&
      !coarsePointer() &&
      !input.disabled &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      event.key.length === 1
    )
      input.focus({ preventScroll: true });
  });
  window.addEventListener(
    'mousemove',
    event => {
      if (
        !document.body.classList.contains('typing-focus') ||
        document.body.classList.contains('typing-focus-peek')
      )
        return;
      if (!lastPointer) {
        lastPointer = { x: event.clientX, y: event.clientY };
        return;
      }
      if (Math.hypot(event.clientX - lastPointer.x, event.clientY - lastPointer.y) > 32) {
        document.body.classList.add('typing-focus-peek');
      }
    },
    { passive: true }
  );
  openSetup();
  renderPresets();
  renderHistory();
  fresh();
  return {
    activate() {
      active = true;
      if (!coarsePointer() && !input.disabled) input.focus({ preventScroll: true });
    },
    deactivate() {
      active = false;
      document.body.classList.remove('typing-focus', 'typing-focus-peek');
      if (run.start !== null && run.end === null) fresh();
    },
    applyRouteConfig(patch) {
      if (!patch || typeof patch !== 'object') return;
      const next = labConfig({ ...config, ...patch });
      const changed = Object.keys(patch).some(k => next[k] !== config[k]);
      if (!changed && run && run.end === null && run.start === null) return;
      config = next;
      if (!['time', 'words', 'numbers'].includes(config.mode)) config.style = 'standard';
      persist();
      fresh(active && config.mode !== 'custom' && !coarsePointer());
    },
    getConfig() {
      return config;
    }
  };
}
