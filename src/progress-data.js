// progress-data.js — data layer for the progress page: full-site backup
// export/merge/restore across every 200wpm storage record, with the
// Performance payload validated by performance/backup.js.
import { validatePerformance } from './performance/backup.js';

const importedKey = '200wpm-imported-v1';
const sections = {
  '200wpm-test-lab-v1': 'Tests and presets',
  '200wpm-daily-v1': 'Daily Test',
  'fortyfive-performance-v1': 'Adaptive practice',
  'fortyfive-course-v1': 'Foundations',
  'fortyfive-keys-v2': 'Foundations',
  'fortyfive-fluency-v1': 'Foundations',
  '200wpm-prompt-preferences-v1': 'Typing preferences',
  [importedKey]: 'Imported history'
};
const keyshiftKey =
  /^keyshift-(?:pairs|records|sound|music|game|pace|heat-pace|heat-best-\d{4}-\d{2}-\d{2}|rival-ladder-[a-z0-9-]{1,80})$/i;
const sectionFor = key =>
  Object.hasOwn(sections, key) ? sections[key] : keyshiftKey.test(key) ? 'Type Rivals' : null;
const limit = 10 * 1024 * 1024;
const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
const score = (value, max) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
const finiteDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));

function validateTree(value, depth = 0) {
  if (depth > 24) throw Error('Backup nesting is invalid.');
  if (typeof value === 'number' && !Number.isFinite(value))
    throw Error('Backup contains an invalid number.');
  if (typeof value === 'string' && (value.length > 100000 || value.includes('\0')))
    throw Error('Backup contains invalid text.');
  if (value && typeof value === 'object') {
    if (Object.keys(value).length > 20000) throw Error('Backup contains too many entries.');
    for (const [key, item] of Object.entries(value)) {
      if (['__proto__', 'prototype', 'constructor'].includes(key))
        throw Error('Backup contains an invalid property.');
      validateTree(item, depth + 1);
    }
  }
}
function validDaily(value) {
  return (
    record(value) &&
    Object.entries(value).every(
      ([day, row]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(day) &&
        finiteDate(day) &&
        row &&
        score(row.wpm, 5000) &&
        score(row.accuracy, 100)
    )
  );
}
function validateStorage(key, value) {
  if (!sectionFor(key) || typeof value !== 'string')
    throw Error('Backup contains an unsupported item.');
  const data = JSON.parse(value);
  validateTree(data);
  if (key === 'fortyfive-performance-v1') validatePerformance(data);
  if (
    key === 'fortyfive-course-v1' &&
    (!record(data) ||
      !Number.isInteger(data.unlocked) ||
      data.unlocked < 0 ||
      data.unlocked > 10 ||
      !Array.isArray(data.completed) ||
      data.completed.some(i => !Number.isInteger(i) || i < 0 || i > 10) ||
      (data.mastery != null &&
        (!record(data.mastery) || Object.values(data.mastery).some(item => !record(item)))))
  )
    throw Error('Foundation progress is invalid.');
  if (
    (key === 'fortyfive-keys-v2' || key === 'keyshift-pairs' || key === 'keyshift-records') &&
    !record(data)
  )
    throw Error('Practice records are invalid.');
  if (
    key === 'keyshift-records' &&
    Object.values(data).some(
      row =>
        !record(row) ||
        (row.replay != null &&
          (!record(row.replay) ||
            !Number.isFinite(row.replay.time) ||
            !Array.isArray(row.replay.samples) ||
            row.replay.samples.length < 2)) ||
        (row.positions != null && !Array.isArray(row.positions))
    )
  )
    throw Error('Keyshift replays are invalid.');
  if (
    (key === 'fortyfive-fluency-v1' || key === importedKey) &&
    (!Array.isArray(data) || data.some(item => !record(item)))
  )
    throw Error('History is invalid.');
  if (key === '200wpm-test-lab-v1' && (!record(data) || !Array.isArray(data.history)))
    throw Error('Test history is invalid.');
  if (key === '200wpm-daily-v1' && !validDaily(data)) throw Error('Daily results are invalid.');
}
function read(storage, key, fallback) {
  try {
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
async function checksum(data) {
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(data))
  );
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}
export async function exportAll(storage) {
  const data = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (sectionFor(key)) data[key] = storage.getItem(key);
  }
  return JSON.stringify(
    {
      app: '200 WPM',
      schema: 2,
      exportedAt: new Date().toISOString(),
      checksum: await checksum(data),
      data
    },
    null,
    2
  );
}
export async function previewBackup(text) {
  if (text.length > limit) throw Error('The backup is larger than 10 MB.');
  const bundle = JSON.parse(text);
  if (bundle?.app !== '200 WPM' || ![1, 2].includes(bundle.schema) || !record(bundle.data))
    throw Error('Choose a 200 WPM JSON backup.');
  if ((await checksum(bundle.data)) !== bundle.checksum)
    throw Error('The backup checksum does not match.');
  const data = Object.fromEntries(
    Object.entries(bundle.data).filter(
      ([key]) => bundle.schema !== 1 || key !== 'fortyfive-track-v1'
    )
  );
  for (const [key, value] of Object.entries(data)) validateStorage(key, value);
  return { data, sections: [...new Set(Object.keys(data).map(sectionFor))] };
}
export function restoreBackup(storage, data) {
  for (const [key, value] of Object.entries(data)) validateStorage(key, value);
  const previous = new Map();
  try {
    for (const [key, value] of Object.entries(data)) {
      previous.set(key, storage.getItem(key));
      storage.setItem(key, value);
    }
  } catch {
    for (const [key, value] of previous) {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      } catch {
        /* best-effort rollback: a key that cannot be restored is left as-is rather than throwing over the original error */
      }
    }
    throw Error('The backup could not be restored. Check available browser storage.');
  }
}

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const candidates = [',', '|', ';', '\t'];
  let best = ',',
    bestCount = 0;
  for (const sep of candidates) {
    let count = 0,
      quoted = false;
    for (let i = 0; i < firstLine.length; i++) {
      if (firstLine[i] === '"') quoted = !quoted;
      else if (!quoted && firstLine[i] === sep) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      best = sep;
    }
  }
  return best;
}
function csvRows(text) {
  const sep = detectDelimiter(text);
  const rows = [];
  let row = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (!cell || quoted) quoted = !quoted;
      else cell += char;
    } else if (!quoted && char === sep) {
      row.push(cell);
      cell = '';
    } else if (!quoted && (char === '\n' || char === '\r')) {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      if (char === '\r' && text[i + 1] === '\n') i++;
    } else cell += char;
  }
  if (quoted) throw Error('A CSV field has an unclosed quote.');
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const header = (rows.shift() ?? []).map(key =>
    key
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
  );
  return rows
    .filter(fields => fields.some(field => field.trim()))
    .map(fields => Object.fromEntries(header.map((key, i) => [key, fields[i] ?? ''])));
}
const number = (value, suffix) =>
  typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim()
      ? Number(value.trim().replace(suffix, ''))
      : NaN;
function normalizeRow(raw) {
  const out = {};
  for (const [k, v] of Object.entries(raw))
    out[
      k
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
    ] = v;
  return out;
}
function parseDateValue(when) {
  if (when == null || when === '') return new Date(NaN);
  const s = String(when).trim();
  if (/^\d{10}(?:\.\d+)?$/.test(s)) return new Date(Number(s) * 1000);
  if (/^\d{13}(?:\.\d+)?$/.test(s)) return new Date(Number(s));
  return new Date(s);
}
function importedRow(rawRow, origin) {
  if (!record(rawRow)) return null;
  const row = normalizeRow(rawRow);
  const wpm = number(row.wpm ?? row.speed ?? row.netwpm, /\s*wpm$/i);
  const fromFractionKey = row.acc == null && row.accuracy == null && row.ac != null;
  const suppliedAccuracy = row.acc ?? row.accuracy ?? row.ac;
  let accuracy =
    suppliedAccuracy == null || suppliedAccuracy === '' ? null : number(suppliedAccuracy, /%$/);
  if (
    accuracy !== null &&
    Number.isFinite(accuracy) &&
    accuracy > 0 &&
    accuracy <= 1 &&
    (fromFractionKey || (origin === 'TypeRacer' && !String(suppliedAccuracy).includes('%')))
  ) {
    accuracy = Math.round(accuracy * 1000) / 10;
  }
  const when =
    row.timestamp ?? row.date ?? row.datetime ?? row.datetimeutc ?? row.racedate ?? row.t;
  const date = parseDateValue(when);
  if (
    !score(wpm, 5000) ||
    wpm === 0 ||
    (accuracy !== null && !score(accuracy, 100)) ||
    !Number.isFinite(+date)
  )
    return null;
  const setting = [
    row.mode ?? (origin === 'TypeRacer' ? 'Race' : 'Test'),
    row.mode2,
    row.language ?? row.universe
  ]
    .filter(value => typeof value === 'number' || (typeof value === 'string' && value.trim()))
    .join(' · ')
    .slice(0, 100);
  return { origin, date: date.toISOString(), wpm: Math.round(wpm * 10) / 10, accuracy, setting };
}
export function parseExternal(text, origin) {
  if (!['Monkeytype', 'TypeRacer'].includes(origin) || text.length > limit)
    throw Error('Choose a supported history file under 10 MB.');
  text = text.trim().replace(/^\uFEFF/, '');
  const data = /^[[{]/.test(text) ? JSON.parse(text) : csvRows(text);
  const rows = Array.isArray(data) ? data : (data?.results ?? data?.races ?? data?.data);
  if (!Array.isArray(rows)) throw Error('The file does not contain a list of results.');
  const records = rows.map(row => importedRow(row, origin)).filter(Boolean);
  if (!records.length) throw Error('No recognized results. The file needs speed and date fields.');
  return { records, skipped: rows.length - records.length };
}
const importIdentity = row =>
  JSON.stringify([row.origin, row.date, row.setting, row.wpm, row.accuracy]);
export function mergeImported(storage, records) {
  const prior = read(storage, importedKey, []);
  const saved = new Map(
    (Array.isArray(prior) ? prior : []).filter(record).map(row => [importIdentity(row), row])
  );
  const count = saved.size;
  for (const row of records) saved.set(importIdentity(row), row);
  const recent = [...saved.values()]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-5000);
  storage.setItem(importedKey, JSON.stringify(recent));
  return { added: saved.size - count, retained: recent.length };
}

const modes = {
  time: 'Timed',
  words: 'Words',
  quote: 'Quote',
  custom: 'Custom',
  code: 'Code',
  numbers: 'Numbers',
  zen: 'Zen'
};
const languages = {
  en: 'English',
  fr: 'French',
  es: 'Spanish',
  de: 'German',
  pt: 'Portuguese',
  it: 'Italian'
};
function testLabel(row) {
  try {
    const [
      mode,
      difficulty,
      size,
      style,
      language,
      wordSet,
      quoteSize,
      punctuation,
      digits,
      code,
      version
    ] = JSON.parse(row.key);
    const length =
      size == null ? '' : mode === 'time' || mode === 'zen' ? size + 's' : size + ' items';
    return [
      modes[mode],
      length,
      mode === 'code' ? code.toUpperCase() : languages[language],
      wordSet === 'extended' ? 'extended' : '',
      mode === 'quote' ? quoteSize : '',
      punctuation ? 'punctuation' : '',
      digits ? 'numbers' : '',
      difficulty !== 'standard' ? difficulty : '',
      style !== 'standard' ? style : '',
      mode === 'time' && version !== 'full-duration' ? 'legacy' : ''
    ]
      .filter(Boolean)
      .join(' · ');
  } catch {
    return modes[row.mode] ?? 'Test';
  }
}
function collectTestRows(add, tests) {
  for (const row of Array.isArray(tests) ? tests : []) {
    if (row?.reason !== 'complete' || row.mode === 'zen' || typeof row.key !== 'string') continue;
    add('test:' + row.key, 'Tests · ' + testLabel(row), row);
  }
}

function collectDailyRows(add, daily) {
  if (record(daily))
    for (const [day, row] of Object.entries(daily)) {
      if (!record(row)) continue;
      add('daily', 'Daily Test · Best per day', {
        date: day,
        wpm: row.wpm,
        accuracy: row.accuracy
      });
    }
}

function collectPerformanceRows(add, performance, profiles) {
  for (const row of Array.isArray(performance.history) ? performance.history : []) {
    if (!row || !['baseline', 'endurance', 'review'].includes(row.exercise)) continue;
    const label = [
      'Training',
      row.exercise,
      row.textKind ?? row.content,
      row.duration ? row.duration + 's' : null,
      profiles.get(row.profileId) ?? row.profileId,
      row.layout,
      row.level,
      row.scoringVersion === 3 ? null : 'legacy'
    ]
      .filter(Boolean)
      .join(' · ');
    add(
      'training:' +
        JSON.stringify([
          row.exercise,
          row.content,
          row.duration,
          row.scoringVersion,
          row.corpusVersion
        ]),
      label,
      { date: row.date, wpm: row.netWpm, accuracy: row.accuracy }
    );
  }
}

function collectImportedRows(add, imported) {
  for (const row of Array.isArray(imported) ? imported : []) {
    if (!record(row) || !['Monkeytype', 'TypeRacer'].includes(row.origin)) continue;
    add(
      'imported:' + JSON.stringify([row.origin, row.setting]),
      row.origin + ' · ' + row.setting,
      row
    );
  }
}

function countGameRecords(storage) {
  let wins = 0,
    heats = 0;
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (/^keyshift-heat-best-\d{4}-\d{2}-\d{2}$/.test(key)) heats++;
    if (/^keyshift-rival-ladder-[a-z0-9-]+$/i.test(key) && !/-(?:legacy|placement)$/.test(key)) {
      const tour = read(storage, key, {});
      if (record(tour)) wins += Object.values(tour).filter(row => row?.wins > 0).length;
    }
  }
  return { wins, heats };
}

export function progressSnapshot(storage) {
  const tests = read(storage, '200wpm-test-lab-v1', {}).history;
  const daily = read(storage, '200wpm-daily-v1', {});
  const performance = read(storage, 'fortyfive-performance-v1', {});
  const foundation = read(storage, 'fortyfive-course-v1', {});
  const imported = read(storage, importedKey, []);
  const profiles = new Map(
    Array.isArray(performance.profiles)
      ? performance.profiles.filter(record).map(profile => [profile.id, profile.name])
      : []
  );
  const streams = new Map();
  function add(id, label, row) {
    if (
      !finiteDate(row.date) ||
      !score(row.wpm, 10000) ||
      (row.accuracy !== null && !score(row.accuracy, 100))
    )
      return;
    const stream = streams.get(id) ?? { id, label, rows: [] };
    stream.rows.push(row);
    streams.set(id, stream);
  }
  collectTestRows(add, tests);
  collectDailyRows(add, daily);
  collectPerformanceRows(add, performance, profiles);
  collectImportedRows(add, imported);
  const { wins, heats } = countGameRecords(storage);
  return {
    streams: [...streams.values()].map(stream => ({
      ...stream,
      rows: stream.rows.sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    })),
    lessons: new Set(
      Array.isArray(foundation.completed)
        ? foundation.completed.filter(i => Number.isInteger(i) && i >= 0 && i < 11)
        : []
    ).size,
    wins,
    heats
  };
}
