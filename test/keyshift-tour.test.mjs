import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  rivals,
  frontier,
  legacyTourState,
  readTour,
  duelFor,
  duelProgress,
  recordDuel,
  radioCue,
  pitFocus
} from '../keyshift/tour.js';

test('the fixed ladder starts at 12 WPM and requires a win at each pace up to 200', () => {
  assert.equal(rivals.length, 49);
  assert.equal(rivals[0].pace, 12);
  assert.equal(rivals.at(-1).pace, 200);
  assert.equal(frontier(readTour(null)), 0);
  let save = {};
  for (const [index, rival] of rivals.entries()) {
    if (index) {
      const jump = rival.pace - rivals[index - 1].pace;
      assert(jump > 0);
      if (rival.pace > 99) assert(jump <= (rival.pace > 170 ? 3 : 4));
      if (rival.pace > 191) assert.equal(jump, 3);
    }
    assert.equal(frontier(save), index);
    assert(existsSync(new URL('../public/keyshift/' + rival.portrait, import.meta.url)));
    assert.match(rival.words.join(' '), /^[\x20-\x7e]+$/);
    const duel = duelFor(rival, rival.words.join(' ').length);
    assert(duel.time > 0 && duel.time < 240);
    const lost = recordDuel(save[rival.id], {
      complete: true,
      seconds: duel.time + 3,
      accuracy: 100,
      rivalTime: duel.time
    });
    save = readTour({ ...save, [rival.id]: lost.progress });
    assert.equal(frontier(save), index);
    const win = recordDuel(save[rival.id], {
      complete: true,
      seconds: duel.time - 0.1,
      accuracy: 98,
      rivalTime: duel.time
    });
    save = readTour({ ...save, [rival.id]: win.progress });
    assert.equal(save[rival.id].clean, true);
    assert.equal(save[rival.id].attempts, 2);
    assert.equal(duelFor(rival, rival.words.join(' ').length).time, duel.time);
  }
  assert(rivals.every(rival => save[rival.id].wins === 1));
});

test('quick starters and late chargers keep moving and finish at their listed pace', () => {
  const rook = duelFor(rivals[0], 100),
    ion = duelFor(
      rivals.find(rival => rival.id === 'ion'),
      100
    );
  assert(duelProgress(rook.time * 0.25, rook) > 0.25);
  assert(duelProgress(ion.time * 0.25, ion) < 0.25);
  for (const rival of rivals) {
    const duel = duelFor(rival, 220);
    const series = Array.from({ length: 100 }, (_, i) => duelProgress((duel.time * i) / 100, duel));
    assert(series.every((progress, i) => progress < 1 && (i === 0 || progress > series[i - 1])));
    assert.equal(duelProgress(duel.time, duel), 1);
  }
});

test('radio lines are paced, distinct and prioritized by what happened in the race', () => {
  const sent = new Set();
  const event = {
    seconds: 12,
    since: 3,
    player: 0.44,
    rival: 0.48,
    gap: -15,
    leader: 'ahead',
    streak: true,
    blocked: true,
    sent
  };
  assert.equal(radioCue({ ...event, since: 2 }), null);
  assert.equal(radioCue(event), 'ahead');
  sent.add('ahead');
  assert.equal(radioCue(event), 'boost');
  sent.add('boost');
  assert.equal(radioCue({ ...event, leader: 'passed' }), 'passed');
  assert.equal(radioCue({ ...event, rival: 1 }), 'finish');
  assert.equal(radioCue(event), 'slips');
  sent.add('slips');
  assert.equal(radioCue(event), 'half');
  sent.add('half');
  assert.equal(radioCue(event), 'edge');
});

test('pit coaching prioritizes a repeated slip over a slower clean pair', () => {
  assert.equal(pitFocus({}).pair, 'th');
  assert.equal(
    pitFocus({ th: { n: 4, e: 1, t: 3, m: 500 }, er: { n: 3, e: 0, t: 3, m: 3700 } }).pair,
    'th'
  );
});

test('legacy race numbers and unlocked rivals survive the insertion of new opponents', () => {
  const names = [
    'rook',
    'pip',
    'tess',
    'mira',
    'kito',
    'nash',
    'ion',
    'zia',
    'vale',
    'sol',
    'echo',
    'astra'
  ];
  for (const [course, id] of names.entries())
    assert.equal(rivals.find(rival => rival.course === course).id, id);
  assert.equal(new Set(rivals.map(rival => rival.course)).size, rivals.length);
  const oldProgress = readTour(
    Object.fromEntries(names.slice(0, 3).map(id => [id, { attempts: 1, wins: 1 }]))
  );
  const legacy = legacyTourState(oldProgress, 0);
  assert.equal(legacy.paint, 0);
  assert.equal(rivals[frontier(oldProgress, 0, legacy.course)].id, 'mira');
  assert.equal(rivals[frontier(oldProgress)].id, 'jun');
  assert.equal(
    rivals[frontier(oldProgress, 150, legacyTourState(oldProgress, 9).course)].id,
    'sol'
  );
});
