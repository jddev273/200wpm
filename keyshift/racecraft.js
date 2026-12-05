// racecraft.js — Type Rivals racecraft: division definitions,
// placement (how a measured WPM/accuracy maps to a starting division)
// and sector planning for a run.
import { hasPair, weakest, makeCourse } from './engine.js';

export const landmarks = [
  { name: 'Seawall', color: '#e3a54c' },
  { name: 'Signal Bridge', color: '#59c8db' },
  { name: 'Finish', color: '#e86a6a' }
];

export const divisions = [
  { name: 'Sunbreak Coast', pace: 12 },
  { name: 'Vineyard Hills', pace: 42 },
  { name: 'Moonlight Marina', pace: 86 },
  { name: 'Lighthouse Cup', pace: 150 }
];

export const placementSeconds = 30;
export const placementWords =
  'The morning crew checked the barriers and opened the gate by the bridge. A courier stopped to ask for the quickest way to the harbor. Behind the last house, a narrow lane ran between two dry stone walls. It looked like a shortcut, but the bend at the end was sharper than it seemed. A blue flag waited on one side of the road. Farther along, two mechanics leaned against the wall and talked about a wheel that kept shaking at speed. One of them put the jack back in the truck and spread a paper map across the hood. Every route led to the same square, but only one stayed level all the way past the market. The courier marked it with a pencil, folded the map, and set off before the shops opened. A little later, the bell above the harbor rang and the first boats left for the islands. By the time the road grew busy, a fresh tire was waiting outside the gate and there was just enough time for one more lap. The flag finally came down as the sun swept across the roofs and the whole square filled with light.'.split(
    ' '
  );

export function placementEntry({ wpm, accuracy }, ladder = divisions) {
  if (!Number.isFinite(wpm) || !(accuracy >= 97)) return 0;
  const target = wpm - 10;
  const nearest = ladder.reduce((best, rival) =>
    Math.abs(rival.pace - target) < Math.abs(best.pace - target) ? rival : best
  );
  return nearest.pace === ladder[0].pace ? 0 : nearest.pace;
}

export function planSectors(words) {
  const length = words.join(' ').length,
    count = Math.min(words.length, landmarks.length);
  let start = 0,
    chars = 0,
    wordStart = 0;
  const result = [];
  words.forEach((word, index) => {
    chars += word.length + Number(index < words.length - 1);
    const remaining = words.length - index - 1;
    const last = remaining === 0,
      needed = count - result.length - 1;
    if (
      last ||
      (needed > 0 && (remaining === needed || chars >= (length * (result.length + 1)) / count))
    ) {
      result.push({
        ...landmarks[last ? landmarks.length - 1 : result.length],
        start,
        end: chars,
        wordStart,
        wordEnd: index + 1,
        words: words.slice(wordStart, index + 1)
      });
      start = chars;
      wordStart = index + 1;
    }
  });
  return result;
}

export function referenceTime(fraction, seconds, progress) {
  if (fraction <= 0) return 0;
  if (fraction >= 1) return seconds;
  let left = 0,
    right = seconds;
  for (let i = 0; i < 28; i++) {
    const midpoint = (left + right) / 2;
    if (progress(midpoint) >= fraction) right = midpoint;
    else left = midpoint;
  }
  return right;
}

export function reviewSectors(sectors, times, reference, profiles) {
  let actualStart = 0,
    referenceStart = 0;
  const complete = times.map((time, i) => {
    const duration = time - actualStart,
      loss = duration - (reference[i] - referenceStart);
    actualStart = time;
    referenceStart = reference[i];
    return { sector: sectors[i], duration, loss, index: i };
  });
  if (!complete.length) return null;
  const worst = complete.reduce((a, b) => (a.loss >= b.loss ? a : b));
  const evidence = weakest(profiles[worst.index] ?? {}, 50).find(
    item => item.errors >= 2 && hasPair(item.pair)
  );
  return { ...worst, evidence };
}

export const dailyPaces = [25, 60, 120];
export function heatDay(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
export function heatWords(day) {
  const stamp = Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000);
  const list = makeCourse('sprint', stamp);
  let count = 0,
    index = 0;
  while (count < 285) {
    count += list[index].length + 1;
    index++;
  }
  return list.slice(0, index);
}
