import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  corpus,
  words,
  assessmentWords,
  makePages,
  loadLiterature
} from '../src/performance/content.js';
test('practice and assessment passages and drill vocabularies are separate', () => {
  assert.ok(corpus.practice.length >= 1500);
  assert.ok(corpus.assessment.length >= 1500);
  const trained = new Set(corpus.practice.map(item => item.text));
  assert.ok(corpus.assessment.every(item => !trained.has(item.text)));
  const vocabulary = new Set(words);
  assert.ok(assessmentWords.every(word => !vocabulary.has(word)));
});
test('assessment selection avoids recently seen passage IDs', () => {
  const seen = corpus.assessment.slice(0, 200).map(item => item.id),
    pages = makePages('prose', [], Math.random, 0.75, { pool: 'assessment', recent: seen });
  assert.ok(pages.ids.every(id => !seen.includes(id)));
  assert.ok(pages.pageIds[0].length > 0);
});
test('literary corpus loads separately and uses non-overlapping assessment excerpts', async () => {
  const rows = JSON.parse(fs.readFileSync('public/assets/literary-corpus.json', 'utf8')),
    ids = new Set();
  for (const row of rows) {
    assert.ok(!ids.has(row.id));
    ids.add(row.id);
  }
  assert.ok(rows.length > 1800);
  const previous = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => rows });
  await loadLiterature();
  globalThis.fetch = previous;
  const pages = makePages('literary', [], Math.random, 0.75, { pool: 'assessment' });
  assert.ok(pages.length > 10);
  assert.ok(pages.ids.every(id => rows.find(item => item.id === id).pool === 'assessment'));
});
