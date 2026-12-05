// competition.js — Type Rivals competition model: rival pacing, ghost
// recording/playback, and the shareable challenge links. Challenge data
// arrives via the URL hash and is decoded as hostile input (length,
// charset, version and monotonicity all validated).
import { circuits } from './engine.js';
import { clamp } from '../src/util.js';

export const MAX_RACE = 240;
export const METERS_PER_CHARACTER = 3.9;

export function raceGap(progress, playerProgress, courseMeters) {
  const gap = Math.round(Math.abs(progress - playerProgress) * courseMeters);
  if (!gap) return 'Even';
  return (progress > playerProgress ? '+' : '−') + gap + ' m';
}
export function raceVerdict(name, seconds, { time, progress }) {
  const delta = Math.abs(seconds - time);
  if (delta === 0) return 'You finished level with ' + name + '.';
  const margin = delta < 0.01 ? 'less than 0.01s' : delta.toFixed(2) + 's';
  if (seconds > time) return 'You finished ' + margin + ' behind ' + name + '.';
  const remaining =
    progress < 1
      ? ' When you crossed, ' +
        name +
        ' had covered ' +
        Math.floor(progress * 100) +
        '% of the course.'
      : '';
  return 'You finished ' + margin + ' ahead of ' + name + '’s finish time.' + remaining;
}
export const localRivals = [
  { id: 'rook', name: 'Rook', factor: 0.82, color: '#f8946a' },
  { id: 'mira', name: 'Mira', factor: 1, color: '#a9de99' },
  { id: 'ion', name: 'Ion', factor: 1.17, color: '#c1adeb' }
];
export function rivalsFor(pace, length) {
  return localRivals.map((r, j) => ({
    ...r,
    time: (length * 12) / (pace * r.factor),
    phase: j * 0.33
  }));
}
export function rivalProgress(racer, seconds) {
  const t = clamp(seconds / racer.time, 0, 1);
  return t + Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI + racer.phase) * 0.04;
}
export function ghostProgress(ghost, seconds) {
  if (seconds >= ghost.time) return 1;
  const position = (seconds / ghost.time) * (ghost.samples.length - 1);
  const i = Math.floor(position),
    t = position - i;
  return (
    (ghost.samples[i] + ((ghost.samples[i + 1] ?? ghost.samples[i]) - ghost.samples[i]) * t) / 1000
  );
}
export function saveSample(samples, time, fraction) {
  const tail = samples.at(-1);
  if (tail && time < tail[0]) return;
  const sample = [time, clamp(Math.round(fraction * 1000), tail?.[1] ?? 0, 1000)];
  if (tail && time === tail[0]) samples[samples.length - 1] = sample;
  else samples.push(sample);
}
export function buildGhost(course, time, samples) {
  if (!Number.isFinite(time) || time < 3 || time > MAX_RACE) return null;
  const ticks = [];
  let i = 0;
  for (let j = 0; j <= 50; j++) {
    const at = (time * j) / 50;
    while (i < samples.length - 2 && samples[i + 1][0] < at) i++;
    const [before, value] = samples[i],
      [after, next] = samples[i + 1] ?? samples[i];
    ticks.push(
      clamp(
        Math.round(value + (next - value) * clamp((at - before) / (after - before || 1), 0, 1)),
        0,
        1000
      )
    );
  }
  ticks[0] = 0;
  ticks[ticks.length - 1] = 1000;
  return { course, time: Math.round(time * 1000) / 1000, samples: ticks };
}
export function decodeChallenge(hash, key = 'ghost', courseCount = circuits.length) {
  const prefix = '#' + key + '=';
  if (!hash.startsWith(prefix)) return null;
  const code = hash.slice(prefix.length);
  if (code.length > 650 || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const [version, course, time, samples] = JSON.parse(
      atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    );
    if (
      (version !== 1 && !(key === 'duel' && version === 2)) ||
      !Number.isInteger(course) ||
      course < 0 ||
      course >= courseCount ||
      !Number.isFinite(time) ||
      time < 3 ||
      time > MAX_RACE
    )
      return null;
    if (
      !Array.isArray(samples) ||
      samples.length !== 51 ||
      samples[0] !== 0 ||
      samples.at(-1) !== 1000
    )
      return null;
    if (
      !samples.every(
        (n, i) => Number.isInteger(n) && n >= 0 && n <= 1000 && (i === 0 || n >= samples[i - 1])
      )
    )
      return null;
    return version === 2 ? { course, time, samples, edition: 2 } : { course, time, samples };
  } catch {
    return null;
  }
}
export function encodeChallenge(ghost, key = 'ghost') {
  const code = btoa(
    JSON.stringify([
      key === 'duel' && ghost.edition === 2 ? 2 : 1,
      ghost.course,
      ghost.time,
      ghost.samples
    ])
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return '#' + key + '=' + code;
}
