// progress-view.js — the progress page: score history charts and the
// backup/restore UI. Data shaping and backup parsing live in
// progress-data.js; this file renders them.
import {
  exportAll,
  mergeImported,
  parseExternal,
  previewBackup,
  progressSnapshot,
  restoreBackup
} from './progress-data.js';
import './progress.css';

import { median } from './util.js';

const svgNS = 'http://www.w3.org/2000/svg';
const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric'
});
const dateLabel = date =>
  dateFormat.format(date.length === 10 ? new Date(date + 'T12:00:00') : new Date(date));
const speed = value => value.toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' WPM';

export function mountProgress(root) {
  root.innerHTML = `
    <header class="progress-heading"><h1 id="progress-title">Your progress</h1><p>See how your pace changes across comparable runs.</p></header>
    <div class="progress-totals"></div>
    <section class="progress-panel" aria-labelledby="progress-results">
      <div class="progress-controls"><h2 id="progress-results">Speed history</h2><label>Format <select id="progress-stream"></select></label></div>
      <p id="progress-empty">Finish a typing test or import your history to get started.</p>
      <div id="progress-series" hidden>
        <dl id="progress-stats"></dl>
        <svg id="progress-chart" viewBox="0 0 600 118" role="img"></svg>
        <details><summary>Recent scores</summary><div class="progress-scroll"><table><thead><tr><th scope="col">Date</th><th scope="col">Speed</th><th scope="col">Accuracy</th></tr></thead><tbody id="progress-rows"></tbody></table></div></details>
      </div>
    </section>
    <section class="progress-panel" aria-labelledby="progress-backup">
      <h2 id="progress-backup">Back up &amp; restore your progress</h2>
      <p>Save a personal backup of your tests, presets, custom passages, lessons, Daily scores, and Type Rivals progress so you never lose it.</p>
      <div class="progress-controls"><button type="button" id="progress-export">Download backup</button><label>Restore from file <input id="progress-restore-file" type="file" accept=".json,application/json"></label></div>
      <div id="progress-confirm" hidden><p id="progress-restore-preview"></p><button id="progress-restore" type="button">Replace included data</button> <button id="progress-cancel" type="button">Cancel</button></div>
      <p id="progress-backup-status" role="status"></p>
    </section>
    <section class="progress-panel" aria-labelledby="progress-import">
      <h2 id="progress-import">Bring your typing history</h2>
      <p>Import a Monkeytype results.csv / JSON export, or TypeRacer CSV / JSON race history. Imported scores keep their own series.</p>
      <div class="progress-controls">
        <label>Source <select id="progress-source"><option>Monkeytype</option><option>TypeRacer</option></select></label>
        <label>History file <input id="progress-history-file" type="file" accept=".csv,.json,text/csv,application/json"></label>
        <button id="progress-add" type="button" hidden>Add results</button>
      </div>
      <p id="progress-import-status" role="status"></p>
    </section>`;
  const $ = id => root.querySelector('#progress-' + id);
  const streamSelect = $('stream');
  let snapshot,
    pendingRestore,
    pendingHistory,
    restoreRead = 0,
    historyRead = 0;
  const textElement = (name, text) =>
    Object.assign(document.createElement(name), { textContent: text });
  function render() {
    snapshot = progressSnapshot(localStorage);
    const selection = streamSelect.value;
    streamSelect.replaceChildren(
      ...snapshot.streams.map(({ id, label, rows }) => new Option(label + ' · ' + rows.length, id))
    );
    if (snapshot.streams.some(stream => stream.id === selection)) streamSelect.value = selection;
    const totals = root.querySelector('.progress-totals');
    totals.replaceChildren(
      ...[
        [snapshot.lessons + '/11', 'Foundation lessons'],
        [snapshot.wins, 'Rival wins across profiles'],
        [snapshot.heats, 'Daily Heat best times']
      ].map(([value, label]) => {
        const card = document.createElement('div');
        card.append(textElement('strong', value), textElement('span', label));
        return card;
      })
    );
    renderScores();
  }
  function renderScores() {
    const stream = snapshot.streams.find(item => item.id === streamSelect.value);
    $('empty').hidden = !!stream;
    streamSelect.disabled = !stream;
    $('series').hidden = !stream;
    if (!stream) return;
    const recent = stream.rows.slice(-30),
      latest = recent.at(-1),
      best = stream.rows.reduce((top, row) => Math.max(top, row.wpm), 0);
    const sorted = recent.map(row => row.wpm).sort((a, b) => a - b);
    const medianWpm = median(sorted);
    $('stats').replaceChildren(
      ...[
        ['Latest', latest.wpm],
        ['Median · last ' + recent.length, medianWpm],
        ['Best', best]
      ].map(([label, value]) => {
        const tile = document.createElement('div');
        tile.append(textElement('dt', label), textElement('dd', speed(value)));
        return tile;
      })
    );
    const min = Math.max(0, sorted[0] - 3),
      max = sorted.at(-1) + 3;
    const points = recent.map((row, i) => [
      recent.length === 1 ? 300 : 10 + (580 * i) / (recent.length - 1),
      103 - ((row.wpm - min) / (max - min)) * 88
    ]);
    const path = document.createElementNS(svgNS, 'polyline');
    path.setAttribute('points', points.map(point => point.join(',')).join(' '));
    const dots = points.map(([x, y]) => {
      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('cx', x);
      circle.setAttribute('cy', y);
      circle.setAttribute('r', 3);
      return circle;
    });
    const chart = $('chart');
    chart.replaceChildren(path, ...dots);
    chart.setAttribute(
      'aria-label',
      `Last ${recent.length} scores, from ${speed(recent[0].wpm)} to ${speed(latest.wpm)}. Detailed scores below.`
    );
    $('rows').replaceChildren(
      ...[...recent].reverse().map(row => {
        const tr = document.createElement('tr');
        tr.append(
          ...[
            dateLabel(row.date),
            speed(row.wpm),
            row.accuracy == null ? '—' : row.accuracy + '%'
          ].map(value => textElement('td', value))
        );
        return tr;
      })
    );
  }
  streamSelect.addEventListener('change', renderScores);
  $('export').addEventListener('click', async () => {
    try {
      const data = await exportAll(localStorage);
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = '200-wpm-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('backup-status').textContent = 'Backup downloaded.';
    } catch (error) {
      $('backup-status').textContent = error.message;
    }
  });
  $('restore-file').addEventListener('change', async event => {
    const file = event.target.files[0],
      request = ++restoreRead;
    pendingRestore = null;
    $('confirm').hidden = true;
    $('backup-status').textContent = '';
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error('The backup is larger than 10 MB.');
      const backup = await previewBackup(await file.text());
      if (request !== restoreRead) return;
      if (!backup.sections.length) throw Error('This backup has no saved progress.');
      pendingRestore = backup.data;
      $('confirm').hidden = false;
      $('restore-preview').textContent =
        'This file will replace saved data for ' +
        backup.sections.join(', ') +
        '. Data outside this file will stay.';
    } catch (error) {
      if (request === restoreRead) $('backup-status').textContent = error.message;
    }
  });
  $('cancel').addEventListener('click', () => {
    restoreRead++;
    pendingRestore = null;
    $('confirm').hidden = true;
    $('restore-file').value = '';
  });
  $('restore').addEventListener('click', () => {
    if (!pendingRestore) return;
    try {
      restoreBackup(localStorage, pendingRestore);
      window.location.reload();
    } catch (error) {
      $('backup-status').textContent = error.message;
    }
  });
  $('source').addEventListener('change', () => {
    historyRead++;
    pendingHistory = null;
    $('add').hidden = true;
    $('history-file').value = '';
    $('import-status').textContent = '';
  });
  $('history-file').addEventListener('change', async event => {
    const file = event.target.files[0],
      request = ++historyRead,
      source = $('source').value;
    pendingHistory = null;
    $('add').hidden = true;
    $('import-status').textContent = '';
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error('The history file is larger than 10 MB.');
      const parsed = parseExternal(await file.text(), source);
      if (request !== historyRead) return;
      pendingHistory = parsed.records;
      $('add').hidden = false;
      $('import-status').textContent =
        `${parsed.records.length} results found${parsed.skipped ? ` · ${parsed.skipped} rows skipped` : ''}.`;
    } catch (error) {
      if (request === historyRead) $('import-status').textContent = error.message;
    }
  });
  $('add').addEventListener('click', () => {
    try {
      if (!pendingHistory) return;
      const source = pendingHistory[0].origin;
      const { added, retained } = mergeImported(localStorage, pendingHistory);
      pendingHistory = null;
      $('add').hidden = true;
      $('history-file').value = '';
      render();
      const imported = snapshot.streams.find(stream => stream.label.startsWith(source + ' · '));
      if (imported) {
        streamSelect.value = imported.id;
        renderScores();
      }
      $('import-status').textContent =
        `${added} new results added · ${retained} imported results stored.`;
    } catch (error) {
      $('import-status').textContent = error.message;
    }
  });
  window.addEventListener('storage', () => {
    if (!root.hidden) render();
  });
  render();
  return { refresh: render };
}
