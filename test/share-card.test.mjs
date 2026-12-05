import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyShareText,
  buildRivalsShare,
  buildTestShare,
  speedMilestone,
  xIntentUrl
} from '../src/share-card.js';

test('speedMilestone finds the highest crossed typing benchmark', () => {
  assert.equal(speedMilestone(42), null);
  assert.equal(speedMilestone(60), 60);
  assert.equal(speedMilestone(108), 100);
  assert.equal(speedMilestone(204), 200);
});

test('buildTestShare highlights personal best gains and milestones cleanly', () => {
  const first = buildTestShare({
    wpm: 84,
    raw: 88,
    accuracy: 98,
    consistency: 91,
    caption: '60-second test',
    isPB: true,
    previousBest: 0
  });
  assert.equal(first.badge, 'NEW PERSONAL BEST');
  assert.match(first.text, /New personal best on 200 WPM! 84 WPM · 98% accuracy/);

  const milestone = buildTestShare({
    wpm: 104,
    raw: 108,
    accuracy: 99,
    consistency: 94,
    caption: '60-second test',
    isPB: true,
    previousBest: 97
  });
  assert.equal(milestone.badge, 'NEW PB · 100 WPM MILESTONE');
  assert.match(milestone.text, /\(\+7 WPM\)/);

  const regular = buildTestShare({
    wpm: 78,
    raw: 82,
    accuracy: 96,
    consistency: 89,
    caption: '30-second test',
    isPB: false,
    previousBest: 95
  });
  assert.equal(regular.badge, null);
  assert.match(regular.text, /200 WPM · 30-second test: 78 WPM · 96% accuracy · 89% consistency/);
});

test('buildDailyShareText includes new daily best and multi-day streaks', () => {
  const res = buildDailyShareText({
    day: '2026-11-20',
    wpm: 96,
    accuracy: 98.5,
    streak: 5,
    isNewBest: true,
    url: 'https://200wpm.com/?daily=2026-11-20'
  });
  assert.equal(res.badge, 'NEW DAILY BEST');
  assert.match(res.text, /New daily best on 200 WPM!/);
  assert.match(res.text, /5-day streak/);
  assert.match(res.text, /2026-11-20/);
});

test('buildRivalsShare crafts tailored copy for rival defeats, gold, champion, and friend ghosts', () => {
  const win = buildRivalsShare({
    kind: 'duel',
    rivalName: 'Volt',
    rivalPace: 110,
    divisionName: 'Coast Cup',
    wpm: 114,
    accuracy: 98,
    seconds: 18.42,
    won: true,
    gold: true,
    divisionCleared: false,
    champion: false,
    hasGhost: true,
    url: 'https://200wpm.com/rivals/#duel=abc'
  });
  assert.equal(win.badge, 'GOLD WIN');
  assert.equal(win.headline, 'Volt defeated');
  assert.match(
    win.text,
    /Just beat Volt \(110 WPM\) in Type Rivals! 114 WPM · 98% accuracy \(18\.42s · Gold\) — race my ghost:/
  );

  const champ = buildRivalsShare({
    kind: 'duel',
    rivalName: 'Apex',
    rivalPace: 200,
    divisionName: 'Grand Prix',
    wpm: 203,
    accuracy: 99,
    seconds: 12.1,
    won: true,
    gold: true,
    divisionCleared: true,
    champion: true,
    hasGhost: true,
    url: 'https://200wpm.com/rivals/#duel=xyz'
  });
  assert.equal(champ.badge, 'TYPE RIVALS CHAMPION');
  assert.match(champ.text, /Just became Type Rivals Champion/);

  const ghost = buildRivalsShare({
    kind: 'challenge',
    rivalName: 'Rook',
    rivalPace: 40,
    wpm: 52,
    accuracy: 97,
    seconds: 21.5,
    won: true,
    hasGhost: true,
    url: 'https://200wpm.com/rivals/#duel=rematch'
  });
  assert.equal(ghost.badge, 'GHOST BEATEN');
  assert.match(ghost.text, /Beat a friend’s ghost/);
  assert.match(xIntentUrl(win.text), /^https:\/\/x\.com\/intent\/tweet\?text=/);
});
