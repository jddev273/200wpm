// test-lab-engine.js — the test lab's run engine.
//
// Owns lab configuration (modes, languages, code tests), passage/quote
// selection, the LabRun state machine, and per-key evidence statistics
// (keystrokeStats, focusPattern, consistency). No DOM access: test-lab.js
// renders what this module computes.
import { benchmarkPools } from './benchmark-words.js';
import { lowerMedian, upperMedian } from './util.js';
import { strictSpaceDenied, keepActiveWord } from './typing-rules.js';
import { words as extendedWords } from './performance/content.js';

export const vocabulary = {
  en: 'the of and to in is you that it he was for on are as with his they at be this have from or one had by word but not what all were we when your can said there use an each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first water been call who oil its now find long down day did get come made may part over new sound take only little work know place year live back give most very after thing our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came want show also around form three small set put end does another well large must big even such because turn here why ask went men read need land different home us move try kind hand picture again change off play spell air away house point page letter mother answer found study still learn should world high light open walk next school close run group both often together',
  fr: 'le la les de des un une et en du dans il elle nous vous ils qui que quoi avec pour par sur sous sans est sont avoir faire dire aller voir venir prendre savoir vouloir pouvoir même très bien plus après avant déjà toujours jamais quand alors aussi seulement pas grand petit bon beau maison porte table livre jour nuit matin soir eau lumière monde temps chemin ville rue marché famille enfant travail école français forêt fenêtre près loin rouge bleu vite lent écrire lire écouter parler jouer vivre rêve cœur idée début fin',
  es: 'el la los las un una de del y en es por para con no si al como más menos que quien cuando donde todo nada algo bien mal muy ahora luego antes después día noche mañana tarde agua tierra casa puerta mesa libro calle ciudad pueblo mundo tiempo camino luz viento mar montaña escuela familia persona trabajo comer beber vivir salir entrar saber ver hacer decir pensar poder querer tomar llegar llevar tener ser estar voy eres somos están rápido despacio fácil difícil pequeño grande nuevo viejo primera última nombre palabra escribir leer música árbol corazón',
  de: 'der die das den dem des ein eine einer und oder in im am an zu von für mit auf aus über unter bei nicht kein ist sind war sein haben werden können wollen sollen müssen auch noch schon wieder immer heute morgen jetzt dann dort hier sehr mehr gut groß klein neu alt Wort Haus Tür Tisch Buch Straße Stadt Welt Zeit Tag Nacht Wasser Licht Wind Meer Berg Weg Schule Arbeit Familie Freund Mensch schreiben lesen sprechen hören lernen leben gehen sehen machen sagen denken wissen kommen finden bleiben schnell langsam schön',
  pt: 'o a os as um uma de do da e em é por para com sem não se que quem quando onde tudo nada bem mal muito pouco agora depois antes dia noite manhã tarde água terra casa porta mesa livro rua cidade mundo tempo caminho luz vento mar montanha escola família trabalho comer beber viver sair entrar saber ver fazer dizer pensar poder querer tomar chegar levar ter ser estar rápido devagar fácil difícil pequeno grande novo velho nome palavra escrever ler música árvore coração',
  it: 'il lo la i gli le un uno una di del della e in è per con senza non che chi quando dove tutto nulla bene male molto poco ora poi prima dopo giorno notte mattina sera acqua terra casa porta tavolo libro strada città mondo tempo via luce vento mare monte scuola famiglia lavoro mangiare bere vivere uscire entrare sapere vedere fare dire pensare potere volere prendere arrivare portare avere essere stare veloce piano facile difficile piccolo grande nuovo vecchio nome parola scrivere leggere musica albero cuore'
};
const drillPatterns = new Set();
for (const word of extendedWords) {
  for (let i = 0; i + 1 < word.length; i++) {
    drillPatterns.add(word.slice(i, i + 2));
    if (i + 2 < word.length) drillPatterns.add(word.slice(i, i + 3));
  }
}
const quotes = [
  {
    text: 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.',
    source: 'pride'
  },
  {
    text: 'There was nothing so very remarkable in that; nor did Alice think it so very much out of the way to hear the Rabbit say to itself, “Oh dear! Oh dear! I shall be late!”',
    source: 'alice'
  },
  { text: 'You see, but you do not observe. The distinction is clear.', source: 'sherlock' },
  {
    text: 'The road wound through the trees, and beyond the last turn the hills opened onto a wide valley. A few windows were still lit on the other side of the river.',
    source: 'original'
  },
  {
    text: 'The best question was the one that changed what they planned to build. After lunch, the whole team went back to the workshop and drew a smaller version.',
    source: 'original'
  },
  {
    text: 'At the edge of the harbor a gull called twice. The boat rocked gently against the pier, and the lantern cast a small circle of light on the water.',
    source: 'original'
  },
  {
    text: 'The last train left the station just after sunset. Through the window, we watched the last light shift from the roofs to the river, and then to the far side of the valley. A conductor walked down the aisle and asked if anyone needed directions for the next stop. By the time she reached our seats, everyone had put away their maps.',
    source: 'original'
  }
];
export function fallbackQuote(size, random = Math.random) {
  const eligible = quotes.filter(({ text }) =>
    size === 'short'
      ? text.length <= 150
      : size === 'medium'
        ? text.length > 150 && text.length <= 275
        : size === 'long'
          ? text.length >= 276
          : true
  );
  const { text, source } = eligible[Math.floor(random() * eligible.length)];
  return { text: text.replaceAll('“', '"').replaceAll('”', '"'), source };
}
export const codeLanguages = {
  js: 'JavaScript',
  ts: 'TypeScript',
  py: 'Python',
  rust: 'Rust',
  go: 'Go',
  cpp: 'C++',
  sql: 'SQL',
  html: 'HTML'
};
const code = {
  js: 'const totals = new Map();\nfor (const item of items) {\n  const count = totals.get(item.name) ?? 0;\n  totals.set(item.name, count + item.quantity);\n}\nconsole.log([...totals]);',
  py: 'def running_total(values):\n    total = 0\n    for value in values:\n        total += value\n        yield total\n\nresult = list(running_total([2, 5, 8]))',
  ts: `type Task = { title: string; done: boolean };
function pending(tasks: Task[]): string[] {
  return tasks.filter(task => !task.done).map(task => task.title);
}`,
  rust: `fn total(values: &[i32]) -> i32 {
    values.iter().copied().sum()
}
let values = [3, 5, 8];
assert_eq!(total(&values), 16);`,
  go: `func countWords(words []string) map[string]int {
    counts := make(map[string]int)
    for _, word := range words {
        counts[word]++
    }
    return counts
}`,
  cpp: `int total(const std::vector<int>& values) {
    int result = 0;
    for (const int value : values) {
        result += value;
    }
    return result;
}`,
  sql: 'SELECT category, COUNT(*) AS item_count\nFROM inventory\nWHERE active = TRUE\nGROUP BY category\nHAVING COUNT(*) >= 3\nORDER BY item_count DESC;',
  html: '<section aria-labelledby="summary">\n  <h2 id="summary">Practice results</h2>\n  <p>Keep your pace steady.</p>\n</section>'
};
export const modes = ['time', 'words', 'quote', 'custom', 'code', 'numbers', 'zen'];
export const labDefaults = {
  mode: 'time',
  seconds: 30,
  count: 25,
  language: 'en',
  wordSet: 'common',
  quoteSize: 'any',
  code: 'js',
  custom: '',
  punctuation: false,
  digits: false,
  difficulty: 'standard',
  theme: 'paper',
  caret: 'line',
  font: '22',
  sound: false,
  soundStyle: 'tactile',
  focus: true,
  hideStats: false,
  pace: 0,
  minAccuracy: 0,
  minWpm: 0,
  style: 'standard',
  tag: ''
};
const pick = (value, list, fallback) => (list.includes(value) ? value : fallback);
const bounded = (value, min, max, fallback) =>
  Number.isFinite(Number(value))
    ? Math.min(max, Math.max(min, Math.round(Number(value))))
    : fallback;
export function labConfig(input = {}) {
  if (!input || typeof input !== 'object') input = {};
  const text = key => (typeof input[key] === 'string' ? input[key] : '');
  const options = { ...labDefaults };
  for (const key of [
    'punctuation',
    'digits',
    'sound',
    'focus',
    'hideStats',
    'strictSpace',
    'wordLock'
  ])
    options[key] = (input[key] ?? options[key]) === true;
  for (const [key, list] of Object.entries({
    mode: modes,
    language: Object.keys(vocabulary),
    wordSet: ['common', 'extended', 'literary200', 'literary1000', 'literary5000'],
    quoteSize: ['any', 'short', 'medium', 'long'],
    code: Object.keys(code),
    difficulty: ['standard', 'stop', 'expert', 'master'],
    theme: ['paper', 'night', 'ocean', 'high-contrast'],
    caret: ['line', 'block', 'underline', 'none'],
    font: ['18', '22', '28', '34'],
    style: ['standard', 'blind', 'reverse', 'no-space'],
    soundStyle: ['tactile', 'click', 'soft']
  })) {
    options[key] = pick(input[key], list, options[key]);
  }
  for (const [key, min, max] of [
    ['seconds', 5, 600],
    ['count', 5, 500],
    ['pace', 0, 350],
    ['minAccuracy', 0, 100],
    ['minWpm', 0, 350]
  ])
    options[key] = bounded(input[key] ?? options[key], min, max, options[key]);
  options.custom = text('custom').slice(0, 12000);
  options.tag = text('tag').trim().slice(0, 32);
  return options;
}
export function labText(config, random = Math.random) {
  const choose = list => list[Math.floor(random() * list.length)];
  if (config.mode === 'zen') return '';
  if (config.mode === 'custom')
    return config.custom.normalize('NFC').replace(/\r\n?/g, '\n').replaceAll('\t', '    ').trim();
  if (config.mode === 'code') return code[config.code];
  if (config.mode === 'quote') return fallbackQuote(config.quoteSize, random).text;
  const pool =
    (config.language === 'en' && benchmarkPools[config.wordSet]) ||
    (config.language === 'en' && config.wordSet === 'extended'
      ? extendedWords
      : vocabulary[config.language].split(' '));
  const size = config.mode === 'time' ? 110 : config.count;
  let prior = '';
  return Array.from({ length: size }, (_, index) => {
    let word =
      config.mode === 'numbers' || (config.digits && index % 9 === 8)
        ? String(10 + Math.floor(random() * 990))
        : choose(pool);
    if (word === prior && config.mode !== 'numbers')
      word = pool[(pool.indexOf(word) + 1) % pool.length];
    prior = word;
    if (config.style === 'reverse') word = [...word].reverse().join('');
    if (config.punctuation && config.mode !== 'numbers') {
      if (index % 8 === 0) word = word[0].toLocaleUpperCase(config.language) + word.slice(1);
      if (index % 4 === 3) word += index % 8 === 7 ? '.' : ',';
    }
    return word;
  }).join(config.style === 'no-space' ? '' : ' ');
}
export function labIdentity(config, target = '') {
  const spec = [
    config.mode,
    config.difficulty,
    config.mode === 'time' || config.mode === 'zen'
      ? config.seconds
      : config.mode === 'words' || config.mode === 'numbers'
        ? config.count
        : null,
    config.style,
    config.language,
    config.wordSet,
    config.quoteSize,
    config.punctuation,
    config.digits,
    config.mode === 'code' ? config.code : null
  ];
  if (config.mode === 'time') spec.push('full-duration');
  if (config.strictSpace || config.wordLock)
    spec.push('rules', !!config.strictSpace, !!config.wordLock);
  if (config.mode === 'custom') {
    let hash = 2166136261;
    for (const char of target) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
    spec.push(hash >>> 0);
  }
  return JSON.stringify(spec);
}
export class LabRun {
  constructor(config, text, refill = null) {
    this.config = config;
    this.text = text;
    this.target = [...text];
    this.typed = [];
    this.start = null;
    this.end = null;
    this.reason = '';
    this.attempts = 0;
    this.hits = 0;
    this.correct = 0;
    this.missed = new Set();
    this.series = [];
    this.refill = refill;
    this.transitions = new Map();
    this.keyEvidence = new Map();
    this.recentKeys = [];
    this.previousSample = null;
    this.paceWindows = [];
    this.wordAt = [];
    this.indexWords(text);
  }
  keystrokeStats() {
    const allSamples = [];
    const slowest = [];
    for (const [char, evidence] of this.keyEvidence.entries()) {
      if (!evidence.samples.length) continue;
      allSamples.push(...evidence.samples);
      if (evidence.samples.length >= 2) {
        const median = Math.round(lowerMedian(evidence.samples));
        slowest.push({ char, median, errors: evidence.errors, attempts: evidence.attempts });
      }
    }
    let medianMs = null;
    if (allSamples.length >= 3) {
      medianMs = Math.round(lowerMedian(allSamples));
    }
    slowest.sort((a, b) => b.median - a.median);
    const peakWpm = this.series.reduce(
      (best, point) => Math.max(best, point.burst ?? point.raw ?? point.wpm ?? 0),
      0
    );
    return { medianMs, peakWpm, slowestKey: slowest[0] ?? null };
  }
  indexWords(text) {
    for (const word of text.split(/(\s+)/u)) {
      const label = word.trim();
      for (let i = 0; i < word.length; i++) this.wordAt.push(label);
    }
  }
  extendTarget(required) {
    while (this.refill && this.target.length < required + 120) {
      const more = this.refill();
      if (!more) break;
      const addition = (this.config.style === 'no-space' ? '' : ' ') + more;
      this.text += addition;
      for (const char of addition) this.target.push(char);
      this.indexWords(addition);
    }
  }
  noteTransition(char, index, now, clean) {
    const previous = this.recentKeys.at(-1);
    const gap = previous ? now - previous.now : 0;
    const expected = this.target[index]?.toLowerCase();
    if (expected && /^[a-z]$/.test(expected)) {
      const evidence = this.keyEvidence.get(expected) ?? { attempts: 0, errors: 0, samples: [] };
      evidence.attempts++;
      if (!clean) evidence.errors++;
      if (
        clean &&
        previous?.index === index - 1 &&
        gap > 0 &&
        gap <= 1500 &&
        evidence.samples.length < 64
      )
        evidence.samples.push(gap);
      this.keyEvidence.set(expected, evidence);
    }
    if (!clean || !/[a-z]/i.test(char) || char.length !== 1) {
      this.recentKeys = [];
      return;
    }
    if (!previous || previous.index !== index - 1 || gap <= 0 || gap > 1500) this.recentKeys = [];
    this.recentKeys.push({ char: char.toLowerCase(), index, now });
    this.recentKeys = this.recentKeys.slice(-3);
    for (let size = 2; size <= this.recentKeys.length; size++) {
      const keys = this.recentKeys.slice(-size);
      const pattern = keys.map(key => key.char).join('');
      if (!drillPatterns.has(pattern)) continue;
      const samples = this.transitions.get(pattern) ?? [];
      if (samples.length < 64) samples.push((now - keys[0].now) / (size - 1));
      this.transitions.set(pattern, samples);
    }
  }
  focusPattern() {
    if (
      !['time', 'words'].includes(this.config.mode) ||
      this.config.language !== 'en' ||
      this.config.style !== 'standard'
    )
      return null;
    const entries = [...this.transitions].filter(([, samples]) => samples.length >= 4);
    if (entries.length < 3) return null;
    const normal = upperMedian(entries.map(([, samples]) => upperMedian(samples)));
    const [pattern, samples] = entries.sort((a, b) => upperMedian(b[1]) - upperMedian(a[1]))[0];
    const ms = upperMedian(samples);
    return ms >= normal * 1.25 ? { pattern, ms: Math.round(ms), count: samples.length } : null;
  }
  consistency() {
    if (this.paceWindows.length < 3) return null;
    const mean =
      this.paceWindows.reduce((total, value) => total + value, 0) / this.paceWindows.length;
    const deviation = Math.sqrt(
      this.paceWindows.reduce((total, value) => total + (value - mean) ** 2, 0) /
        this.paceWindows.length
    );
    return mean ? Math.round(Math.max(0, 100 * (1 - deviation / mean))) : null;
  }
  seconds(now) {
    return this.start === null ? 0 : Math.max(0, ((this.end ?? now) - this.start) / 1000);
  }
  get timed() {
    return this.config.mode === 'time';
  }
  measure(now) {
    const seconds = this.seconds(now),
      correct = this.correct;
    return {
      seconds,
      wpm: seconds > 0 ? Math.round((correct * 12) / seconds) : 0,
      raw: seconds > 0 ? Math.round((this.typed.length * 12) / seconds) : 0,
      accuracy: this.attempts ? Math.round((this.hits / this.attempts) * 100) : 100,
      errors: this.attempts - this.hits,
      correct
    };
  }
  finish(now, reason = 'complete') {
    if (this.end !== null || this.start === null) return;
    this.end = now;
    this.reason = reason;
    const result = this.measure(now);
    if (
      reason === 'complete' &&
      (result.accuracy < this.config.minAccuracy || result.wpm < this.config.minWpm)
    )
      this.reason = 'goal';
  }
  tick(now) {
    if (this.end !== null || this.start === null) return;
    if (this.timed && now >= this.start + this.config.seconds * 1000)
      this.finish(this.start + this.config.seconds * 1000);
    const result = this.measure(now);
    if (result.seconds >= 1 && Math.floor(result.seconds) > (this.series.at(-1)?.at ?? 0)) {
      const previous = this.previousSample ?? { seconds: 0, attempts: 0, errors: 0 };
      const elapsed = result.seconds - previous.seconds;
      const deltaAttempts = Math.max(0, this.attempts - previous.attempts);
      const deltaErrors = Math.max(0, result.errors - previous.errors);
      const burst = elapsed >= 0.4 ? Math.round((deltaAttempts * 12) / elapsed) : result.raw;
      this.series.push({
        at: Math.floor(result.seconds),
        wpm: result.wpm,
        raw: result.raw,
        burst,
        errors: result.errors,
        deltaErrors
      });
      if (elapsed >= 0.75) this.paceWindows.push(deltaAttempts / elapsed);
      this.previousSample = {
        seconds: result.seconds,
        attempts: this.attempts,
        errors: result.errors
      };
    }
  }

  // Accepts one incoming character at target index i into the pending
  // `next` array. Returns 'break' when no further characters may be
  // accepted (strict-space denial, stop-on-error), 'done' when the run
  // finished inside this call (master/expert error), otherwise null.
  acceptCharacter(char, i, now, singleAppend, next) {
    const correct = !this.text || char === this.target[i];
    if (strictSpaceDenied(this.config, char, this.target[i])) return 'break';
    this.attempts++;
    this.hits += Number(correct);
    if (singleAppend) this.noteTransition(char, i, now, correct);
    if (!correct && this.wordAt[i]) this.missed.add(this.wordAt[i]);
    if (!correct && this.config.difficulty === 'stop') return 'break';
    next.push(char);
    this.correct += Number(correct);
    if (!correct && this.config.difficulty === 'master') {
      this.typed = next;
      this.finish(now, 'error');
      return 'done';
    }
    if (this.config.difficulty === 'expert' && /\s/u.test(char)) {
      const word = next.join('').trimEnd().split(/\s+/u).at(-1) ?? '';
      const expected = this.target.slice(0, i).join('').trimEnd().split(/\s+/u).at(-1) ?? '';
      if (word !== expected || !correct) {
        this.typed = next;
        this.finish(now, 'error');
        return 'done';
      }
    }
    return null;
  }

  input(value, now) {
    this.tick(now);
    if (this.end !== null) return;
    const characters = keepActiveWord(this.config, this.typed, [...value.normalize('NFC')]);
    this.extendTarget(characters.length);
    const incoming = characters.slice(0, this.target.length || 20000);
    if (!incoming.length && this.start === null) return;
    if (this.start === null) this.start = now;
    let prefix = 0;
    while (
      prefix < this.typed.length &&
      prefix < incoming.length &&
      this.typed[prefix] === incoming[prefix]
    )
      prefix++;
    const singleAppend = prefix === this.typed.length && incoming.length === prefix + 1;
    if (!singleAppend) this.recentKeys = [];
    for (let i = prefix; i < this.typed.length; i++)
      this.correct -= Number(!this.text || this.typed[i] === this.target[i]);
    const next = this.typed.slice(0, prefix);
    for (let i = prefix; i < incoming.length; i++) {
      const outcome = this.acceptCharacter(incoming[i], i, now, singleAppend, next);
      if (outcome === 'done') return;
      if (outcome === 'break') break;
    }
    this.typed = next;
    if (!this.timed && this.text && next.length === this.target.length) {
      this.finish(
        now,
        this.config.difficulty === 'expert' && next.some((char, i) => char !== this.target[i])
          ? 'error'
          : 'complete'
      );
    }
  }
}
