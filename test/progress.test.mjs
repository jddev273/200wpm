import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exportAll,
  mergeImported,
  parseExternal,
  previewBackup,
  progressSnapshot,
  restoreBackup
} from '../src/progress-data.js';

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: i => [...data.keys()][i] ?? null,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  };
}
test('complete backup restores app data, including custom code and game settings, without touching other keys', async () => {
  const testLab = JSON.stringify({ history: [], config: { custom: '<h1>Title</h1>' } });
  const original = storage({
    '200wpm-test-lab-v1': testLab,
    'keyshift-sound': 'false',
    'keyshift-music': 'false',
    'other-app': 'private'
  });
  const text = await exportAll(original);
  const preview = await previewBackup(text);
  assert.deepEqual(preview.sections, ['Tests and presets', 'Type Rivals']);
  assert(!text.includes('private'));
  const target = storage({ 'fortyfive-course-v1': '{"unlocked":0,"completed":[0]}' });
  restoreBackup(target, preview.data);
  assert.equal(target.getItem('200wpm-test-lab-v1'), testLab);
  assert.equal(target.getItem('keyshift-sound'), 'false');
  assert.equal(target.getItem('keyshift-music'), 'false');
  assert.equal(progressSnapshot(target).lessons, 1);
  const changed = JSON.parse(text);
  changed.data['keyshift-sound'] = 'true';
  await assert.rejects(previewBackup(JSON.stringify(changed)), /checksum/);
});
test('restore verifies all entries before writing and rolls back on storage failure', () => {
  const target = storage({ 'keyshift-sound': 'true' });
  const set = target.setItem;
  target.setItem = (key, value) => {
    if (key === 'keyshift-game') throw Error('full');
    set(key, value);
  };
  assert.throws(
    () => restoreBackup(target, { 'keyshift-sound': 'false', 'keyshift-game': '"tour"' }),
    /could not be restored/
  );
  assert.equal(target.getItem('keyshift-sound'), 'true');
  assert.throws(
    () => restoreBackup(target, { 'keyshift-sound': 'false', unrelated: 'true' }),
    /unsupported/
  );
  assert.equal(target.getItem('keyshift-sound'), 'true');
});
test('competitor CSV and JSON imports normalize, deduplicate and keep separate score series', () => {
  const monkey = parseExternal(
    '\uFEFFwpm,acc,timestamp,mode,mode2,language\r\n100,97.5,1717386650847,time,15,"english"\r\n95,98,1717386650847,time,60,english\r\n,97,1717386650847,time,60,english',
    'Monkeytype'
  );
  assert.equal(monkey.skipped, 1);
  const racer = parseExternal(
    '{"races":[{"speed":"86 WPM","date":"2026-11-01","accuracy":"98%"}]}',
    'TypeRacer'
  );
  const target = storage();
  assert.equal(mergeImported(target, [...monkey.records, ...racer.records]).added, 3);
  assert.equal(mergeImported(target, monkey.records).added, 0);
  assert.deepEqual(
    progressSnapshot(target).streams.map(s => s.rows[0].wpm),
    [100, 95, 86]
  );
});

test('real-world Monkeytype pipe-delimited CSV and TypeRacer CSV/JSON exports parse cleanly', () => {
  const monkeyPipe = parseExternal(
    '_id|isPb|wpm|acc|rawWpm|consistency|charStats|mode|mode2|language|timestamp\n' +
      'abc123|true|112.4|98.5|115.2|91.3|110;2;0;0|time|30|english|1717386650847\n' +
      'abc124|false|108.0|97.2|110.1|89.4|105;3;0;0|words|25|english|1717386750847',
    'Monkeytype'
  );
  assert.equal(monkeyPipe.records.length, 2);
  assert.equal(monkeyPipe.records[0].wpm, 112.4);
  assert.equal(monkeyPipe.records[0].accuracy, 98.5);
  assert.equal(monkeyPipe.records[0].setting, 'time · 30 · english');

  const trCsv = parseExternal(
    'Race #,WPM,Accuracy,Rank,# Racers,Text ID,Date/Time (UTC)\n' +
      '412,94.6,97.8%,1,5,3550463,2026-11-18 19:42:11 UTC\n' +
      '413,98.2,,2,5,3550991,2026-11-19 20:10:00 UTC',
    'TypeRacer'
  );
  assert.equal(trCsv.records.length, 2);
  assert.equal(trCsv.records[0].wpm, 94.6);
  assert.equal(trCsv.records[0].accuracy, 97.8);
  assert.equal(trCsv.records[1].accuracy, null);

  const trApi = parseExternal(
    JSON.stringify([{ wpm: 101.24, ac: 0.986, t: 1717386650.5, universe: 'play' }]),
    'TypeRacer'
  );
  assert.equal(trApi.records.length, 1);
  assert.equal(trApi.records[0].wpm, 101.2);
  assert.equal(trApi.records[0].accuracy, 98.6);
  assert.equal(trApi.records[0].setting, 'Race · play');
});
