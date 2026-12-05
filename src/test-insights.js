// test-insights.js — post-test insight panels for the test lab:
// per-character breakdowns, benchmark bests and the progress-best
// tracking shown after a run.
import {
  buildTestShare,
  copyCardImage,
  downloadCardImage,
  renderShareCard,
  shareAccomplishment,
  shareActionLabel
} from './share-card.js';

const storageKey = '200wpm-test-lab-v1';
const benchmarks = [
  { mode: 'time', amount: 15, label: '15 seconds' },
  { mode: 'time', amount: 30, label: '30 seconds' },
  { mode: 'time', amount: 60, label: '60 seconds' },
  { mode: 'time', amount: 120, label: '120 seconds' },
  { mode: 'words', amount: 10, label: '10 words' },
  { mode: 'words', amount: 25, label: '25 words' },
  { mode: 'words', amount: 50, label: '50 words' },
  { mode: 'words', amount: 100, label: '100 words' }
];
const modeLabels = {
  time: 'Timed',
  words: 'Words',
  quote: 'Quote',
  custom: 'Custom',
  code: 'Code',
  numbers: 'Numbers',
  zen: 'Zen'
};
const element = (name, copy) => {
  const node = document.createElement(name);
  if (copy !== undefined) node.textContent = copy;
  return node;
};

export function characterBreakdown(target, typed, mode) {
  if (mode === 'zen') return [['Typed', typed.length]];
  let correct = 0,
    incorrect = 0;
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === target[i]) correct++;
    else incorrect++;
  }
  const figures = [
    ['Correct', correct],
    ['Uncorrected', incorrect]
  ];
  if (mode !== 'time') figures.push(['Untyped', Math.max(0, target.length - typed.length)]);
  return figures;
}

function resultCaption(config) {
  if (config.mode === 'time') return config.seconds + '-second test';
  if (config.mode === 'words') return config.count + '-word test';
  return modeLabels[config.mode] + ' test';
}

function buildScoreCard(score, consistency, config, day, badge) {
  const metrics = [score.accuracy + '% accuracy'];
  if (consistency !== null) metrics.push(consistency + '% consistency');
  if (Number.isFinite(score.raw) && score.raw > 0) metrics.push(score.raw + ' raw WPM');
  return renderShareCard({
    theme: 'paper',
    brand: '200 WPM',
    badge,
    context: resultCaption(config) + '  ·  ' + day,
    wpm: score.wpm,
    metrics,
    footer: '200wpm.com  ·  Free Typing Speed Test'
  });
}

const resultPanels = new WeakMap();
function resultPanel(result) {
  let panel = resultPanels.get(result);
  if (panel) return panel;
  const section = element('div');
  section.className = 'test-insights';
  const metrics = element('dl');
  metrics.className = 'test-character-metrics';
  const copyCard = element('button', 'Copy card');
  copyCard.type = 'button';
  copyCard.className = 'test-score-card';
  const saveCard = element('button', 'Save PNG');
  saveCard.type = 'button';
  saveCard.className = 'test-score-save';
  const post = element('button', shareActionLabel());
  post.type = 'button';
  post.className = 'test-score-share';
  const actions = element('div');
  actions.className = 'test-insight-actions';
  actions.append(copyCard, saveCard, post);
  const slot = result.querySelector('#lab-share-slot');
  if (slot) {
    section.append(actions);
    slot.replaceChildren(section);
  } else {
    section.append(metrics, actions);
    const header = result.querySelector('.lab-result-head');
    const coach = result.querySelector('.lab-coach');
    if (coach) header.after(coach, section);
    else header.after(section);
  }
  let copy = null;
  if (!result.querySelector('#lab-copy-result')) {
    copy = element('button', 'Copy result');
    copy.type = 'button';
    actions.append(copy);
  }
  const status = element('span');
  status.className = 'test-share-status';
  status.setAttribute('role', 'status');
  actions.append(status);
  panel = { section, metrics, copyCard, saveCard, post, copy, status, hasSlot: !!slot };
  resultPanels.set(result, panel);
  return panel;
}

export function showTestInsights(
  result,
  run,
  score,
  consistency,
  config,
  { isPB = false, previousBest = 0 } = {}
) {
  const { section, metrics, copyCard, saveCard, post, copy, status, hasSlot } = resultPanel(result);
  const valid = Number.isFinite(score.wpm) && score.seconds >= 1.5;
  section.hidden = !valid;
  if (!valid) return;
  status.textContent = '';
  if (!hasSlot) {
    const figures = characterBreakdown(run.target, run.typed, config.mode);
    if (consistency !== null) figures.push(['Consistency', consistency + '%']);
    metrics.replaceChildren(
      ...figures.map(([label, value]) => {
        const item = element('div');
        item.append(element('dt', label), element('dd', String(value)));
        return item;
      })
    );
  }
  const date = new Date();
  const day =
    date.getFullYear() +
    '-' +
    String(date.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(date.getDate()).padStart(2, '0');
  const filename = '200wpm-' + (isPB ? 'pb-' : '') + day + '.png';
  const payload = buildTestShare({
    wpm: score.wpm,
    raw: score.raw,
    accuracy: score.accuracy,
    consistency,
    caption: resultCaption(config),
    isPB,
    previousBest,
    url: 'https://200wpm.com/'
  });
  copyCard.dataset.highlight = isPB ? 'true' : 'false';
  copyCard.textContent = isPB ? 'Copy PB card' : 'Copy card';
  copyCard.onclick = async () => {
    const blob = await buildScoreCard(score, consistency, config, day, payload.badge);
    const outcome = await copyCardImage(blob, filename);
    status.textContent =
      outcome === 'copied'
        ? 'Card copied — paste into Discord, X, or chat.'
        : outcome === 'downloaded'
          ? 'Card saved as PNG.'
          : 'Could not generate card.';
  };
  saveCard.onclick = async () => {
    const blob = await buildScoreCard(score, consistency, config, day, payload.badge);
    status.textContent = downloadCardImage(blob, filename)
      ? 'PNG saved.'
      : 'Could not generate card.';
  };
  post.textContent = shareActionLabel();
  post.onclick = async () => {
    const blob = await buildScoreCard(score, consistency, config, day, payload.badge);
    const outcome = await shareAccomplishment({
      title: payload.title,
      text: payload.text,
      url: 'https://200wpm.com/',
      blob,
      filename
    });
    if (outcome === 'shared') status.textContent = 'Shared.';
  };
  if (copy) {
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(payload.text);
        status.textContent = 'Result copied.';
      } catch {
        status.textContent = 'Clipboard unavailable. Use Save PNG instead.';
      }
    };
  }
}

export function benchmarkBests(history) {
  const bests = new Map();
  for (const record of history) {
    if (
      record?.reason !== 'complete' ||
      !Number.isFinite(record.wpm) ||
      record.wpm < 0 ||
      record.wpm > 5000
    )
      continue;
    let key;
    try {
      key = JSON.parse(record.key);
    } catch {
      continue;
    }
    if (!Array.isArray(key)) continue;
    const [mode, difficulty, amount, style, lang, words, , punctuation, numbers] = key;
    if (
      difficulty !== 'standard' ||
      style !== 'standard' ||
      lang !== 'en' ||
      words !== 'common' ||
      punctuation !== false ||
      numbers !== false
    )
      continue;
    if (!benchmarks.some(entry => entry.mode === mode && entry.amount === amount)) continue;
    if (mode === 'time' && key.at(-1) !== 'full-duration') continue;
    const id = mode + amount;
    if (!bests.has(id) || record.wpm > bests.get(id)) bests.set(id, record.wpm);
  }
  return bests;
}

function readHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(storageKey))?.history;
    return Array.isArray(history) ? history : [];
  } catch {
    return [];
  }
}

function benchmarkHref(mode, amount) {
  const setup = {
    mode,
    language: 'en',
    wordSet: 'common',
    difficulty: 'standard',
    style: 'standard',
    punctuation: false,
    digits: false
  };
  setup[mode === 'time' ? 'seconds' : 'count'] = amount;
  return '/?test=' + encodeURIComponent(JSON.stringify(setup)) + '#tests';
}

function mountBests(root) {
  const heading = root.querySelector('.progress-heading');
  if (!heading) return;
  let panel = root.querySelector('.test-benchmark-panel');
  if (!panel) {
    panel = element('section');
    panel.className = 'progress-panel test-benchmark-panel';
    panel.setAttribute('aria-labelledby', 'test-benchmark-title');
    const title = element('h2', 'Personal bests');
    title.id = 'test-benchmark-title';
    const note = element(
      'p',
      'Saved tests in standard English common-word mode, with punctuation and numbers off.'
    );
    const list = element('div');
    list.className = 'test-benchmark-grid';
    const milestone = element('p');
    milestone.className = 'test-milestone';
    panel.append(title, note, list, milestone);
    heading.after(panel);
  }
  const bests = benchmarkBests(readHistory());
  const list = panel.querySelector('.test-benchmark-grid');
  const minute = bests.get('time60');
  const next = [40, 60, 80, 100, 120, 150, 180, 200].find(goal => minute < goal);
  const goal = panel.querySelector('.test-milestone');
  goal.textContent =
    minute === undefined
      ? 'Road to 200 WPM. Start with a 60-second benchmark.'
      : next === undefined
        ? '200 WPM milestone reached.'
        : 'Road to 200 WPM. Next 60-second milestone: ' + next + ' WPM.';
  list.replaceChildren(
    ...benchmarks.map(({ mode, amount, label }) => {
      const item = element('a');
      item.href = benchmarkHref(mode, amount);
      const score = bests.get(mode + amount);
      item.setAttribute(
        'aria-label',
        label +
          ', ' +
          (score === undefined ? 'no saved score' : score + ' WPM') +
          '. Start this test'
      );
      item.append(
        element('span', label),
        element('strong', score === undefined ? '—' : score + ' WPM')
      );
      return item;
    })
  );
}

export function installProgressBests() {
  const root = document.getElementById('progress-track');
  if (!root) return;
  const refresh = () => {
    if (!root.hidden) mountBests(root);
  };
  new MutationObserver(records => {
    if (
      records.some(
        record => record.type === 'attributes' || !root.querySelector('.test-benchmark-panel')
      )
    )
      refresh();
  }).observe(root, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('storage', event => {
    if (event.key === storageKey) refresh();
  });
  refresh();
}

if (typeof document !== 'undefined') installProgressBests();
