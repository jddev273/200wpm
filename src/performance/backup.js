// backup.js — export, validation and import of Performance progress.
//
// Imports are treated as hostile input: the payload is schema-validated
// (including prototype-pollution key rejection), SHA-256 checksummed, and
// written with rollback to the previous records if any write fails.
const keys = [
  'fortyfive-performance-v1',
  'fortyfive-course-v1',
  'fortyfive-keys-v2',
  'fortyfive-fluency-v1',
  'fortyfive-track-v1'
];
const dangerous = new Set(['__proto__', 'prototype', 'constructor']);
function validate(value, depth = 0) {
  if (depth > 22) throw new Error('Backup nesting is invalid.');
  if (typeof value === 'number' && !Number.isFinite(value))
    throw new Error('Backup contains invalid numbers.');
  if (
    typeof value === 'string' &&
    (value.length > 100000 || value.includes('\u0000') || /[<>]/.test(value))
  )
    throw new Error('Backup contains invalid text.');
  if (value && typeof value === 'object') {
    if (Array.isArray(value) && value.length > 20000) throw new Error('Backup array is too large.');
    for (const [key, item] of Object.entries(value)) {
      if (dangerous.has(key)) throw new Error('Backup contains an invalid property.');
      validate(item, depth + 1);
    }
  }
}
export function validatePerformance(value) {
  if (!value || !Array.isArray(value.history) || value.history.length > 2000)
    throw new Error('Performance history is invalid.');
  for (const row of value.history) {
    if (
      !row ||
      !Number.isFinite(row.netWpm) ||
      row.netWpm < 0 ||
      row.netWpm > 10000 ||
      !Number.isFinite(row.accuracy) ||
      row.accuracy < 0 ||
      row.accuracy > 100 ||
      typeof row.content !== 'string' ||
      row.content.length > 200 ||
      !Number.isFinite(new Date(row.date).getTime())
    )
      throw new Error('A performance result is invalid.');
  }
  if (value.profiles) {
    if (!Array.isArray(value.profiles) || value.profiles.length > 30)
      throw new Error('Keyboard profiles are invalid.');
    for (const profile of value.profiles)
      if (
        typeof profile.id !== 'string' ||
        typeof profile.name !== 'string' ||
        profile.name.length > 40 ||
        !['qwerty', 'colemak', 'dvorak'].includes(profile.layout)
      )
        throw new Error('A keyboard profile is invalid.');
  }
  for (const context of Object.values(value.patterns || {})) {
    if (!context || typeof context !== 'object') throw new Error('Pattern profile is invalid.');
    for (const [pattern, item] of Object.entries(context)) {
      if (
        !/^[a-z]{2,3}$/.test(pattern) ||
        !Number.isFinite(item.attempts) ||
        !Number.isFinite(item.errors) ||
        item.attempts < 0 ||
        item.errors < 0 ||
        !Array.isArray(item.samples) ||
        item.samples.length > 120 ||
        item.samples.some(ms => !Number.isFinite(ms) || ms < 0 || ms > 10000)
      )
        throw new Error('Pattern measurements are invalid.');
    }
  }
}
async function digest(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}
export async function exportProgress(storage = localStorage) {
  const data = {};
  for (const key of keys) {
    const value = storage.getItem(key);
    if (value !== null) data[key] = value;
  }
  return JSON.stringify(
    {
      app: '200 WPM',
      schema: 1,
      exportedAt: new Date().toISOString(),
      checksum: await digest(data),
      data
    },
    null,
    2
  );
}

// Validates one backup record: the per-key shape rules (track enum,
// course progress bounds, and the schema validators for the remaining
// records). The caller checks the key is known and the value a string.
function validateBackupRecord(key, value) {
  if (key === 'fortyfive-track-v1') {
    if (!['advanced', 'foundations'].includes(value)) throw new Error('Invalid track.');
  } else {
    const parsed = JSON.parse(value);
    validate(parsed);
    if (key === 'fortyfive-performance-v1') validatePerformance(parsed);
    if (
      key === 'fortyfive-course-v1' &&
      (!Number.isInteger(parsed.unlocked) ||
        parsed.unlocked < 0 ||
        parsed.unlocked > 10 ||
        !Array.isArray(parsed.completed) ||
        parsed.completed.some(index => !Number.isInteger(index) || index < 0 || index > 10))
    )
      throw new Error('Foundation progress is invalid.');
  }
}

// Restores every key's previous value after a failed import write.
// Best-effort by design: the inner guard comment lives with the loop.
function restorePrevious(storage, previous) {
  for (const key of keys) {
    try {
      if (previous[key] === null) storage.removeItem(key);
      else storage.setItem(key, previous[key]);
    } catch {
      /* best-effort rollback: a key that cannot be restored is left as-is rather than throwing over the original error */
    }
  }
}

export async function importProgress(text, storage = localStorage) {
  if (text.length > 10 * 1024 * 1024) throw new Error('Backup is larger than 10 MB.');
  const bundle = JSON.parse(text);
  if (
    bundle.app !== '200 WPM' ||
    bundle.schema !== 1 ||
    !bundle.data ||
    typeof bundle.data !== 'object'
  )
    throw new Error('This is not a supported 200 WPM backup.');
  if ((await digest(bundle.data)) !== bundle.checksum)
    throw new Error('Backup checksum does not match.');
  for (const [key, value] of Object.entries(bundle.data)) {
    if (!keys.includes(key) || typeof value !== 'string')
      throw new Error('Backup contains an unsupported record.');
    validateBackupRecord(key, value);
  }
  const previous = Object.fromEntries(keys.map(key => [key, storage.getItem(key)]));
  try {
    for (const key of keys) {
      if (key in bundle.data) storage.setItem(key, bundle.data[key]);
      else storage.removeItem(key);
    }
  } catch (error) {
    restorePrevious(storage, previous);
    throw new Error('The backup could not be stored. Existing data was restored where possible.', {
      cause: error
    });
  }
  return bundle.exportedAt;
}
