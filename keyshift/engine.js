// engine.js — Type Rivals race engine: game modes, circuits, seeded
// course generation and run state (enter/erase/accepted/metrics). Pure
// logic; game.js renders and drives it.
export const modes = {
  race: { title: 'Race', seconds: 240, info: 'Finish the passage before the other drivers.' },
  sprint: { title: 'Sprint', seconds: 30, info: 'Common words. A short race for quick reps.' },
  endurance: {
    title: 'Endurance',
    seconds: 60,
    info: 'Common words. Find a pace you can hold for a minute.'
  },
  precision: {
    title: 'Precision',
    seconds: 45,
    info: 'Original dispatches with capitals, numbers and punctuation.'
  },
  drill: {
    title: 'Weak Keys',
    seconds: 30,
    info: 'Words built around the transitions that cost you time.'
  }
};
const words =
  'the from after still just make know would their round right along light close play really should keep place move lead hand think world every route carry house stone field time found never quiet down return road mile into under left road short watch clear line sound track night crest dust iron gate tower orange speed relay turn cross steady below going last can gather first past next there these high clean number lower again drive east warm away pace cool come ahead wait open reset follow hover smooth falling frame edge story still slow word forward state other write mind work ready form point side land white east forty north coast store always spare change order enough copper beam check space focus maintain across moving early late between south share above better open noise reach wide narrow ridge canyon heat wind sand start finish power quick glance sharp easy small clear quick keys clean flow show both another page shape sign swing rain dark frost sun mount rhythm calm build replay type chance length record best solid toward race base push front market heard should break branch bridge price signal cabin coast far passage brake relay shift station carve return drift radio avoid move felt back leave close fuse scan twice ten miles radio gravel climb steep wheel keep wide motion flash pressure path beyond nearly simple measure horizon balance silence value train angle single each whether little through together allow moving letter judge energy position stock orange forest green stone plain piece river'.split(
    ' '
  );
const dispatches = [
  'Control to Keyshift: the east gate opens at 06:15. Hold your line until the blue marker.',
  'At mile 12, the canyon bends left. Leave room for dust, then cross the old relay bridge.',
  'Readback confirmed. The tailwind is 24 km/h, and the next turn is tighter than it looks.',
  'When the beacon flashes twice, shift right. A clear lane runs between Tower 4 and the ridge.',
  'Strip 09 is live. Keep the craft low, carry speed through the wash, and wait for the green light.',
  'Courier, you have 3 parcels. One goes to the ridge station, two go to the west hangar.',
  'Approach the fork at 85 km/h; the left apron is clear. Watch the lights above the pit wall.',
  'The weather has changed. North winds push across the straight, but the marker still stands.',
  'Relay log, 23:41. Both transponders are green. The spare battery is in rack B-7.',
  'Dustline Control: confirm the handoff, turn east, and report your arrival after the final bridge.'
];

export const circuits = [
  {
    name: 'Dustline Dispatch',
    text: 'The first courier crossed the dry basin at dawn. From the ridge, the road looked like a silver thread pulled tight between the towers. By the time the sun reached the canyon floor, the relay station had a fresh battery and a clear line to the coast.'
  },
  {
    name: 'Copper Run',
    text: 'The sun dropped behind the copper cliffs as the crew opened the western gate. A courier swept past the last signal, low enough to stir the sand along the shoulder. In the tower, a light changed from amber to green. The way home was clear.'
  },
  {
    name: 'Blue Beacon',
    text: 'Keep the blue beacon to your left until you reach the old bridge. The road narrows after the ridge, then opens into a long straight across the flats. If dust covers the red markers, follow the lights on the relay towers. They will guide you to the gate.'
  },
  {
    name: 'Last Light',
    text: 'A thin line of light held along the horizon. The courier loosened her grip, watched the next gate, and let the craft settle into the turn. Wind moved across the road in pale ribbons. Ahead, the lamps of the final station came on one by one.'
  },
  {
    name: 'West Relay',
    text: 'No one spoke as the craft left the hangar. The whole crew knew the route by heart, but the wind had changed since morning. At the foot of the canyon, the pilot caught a glimpse of the river and steered toward the bright gap between the cliffs.'
  },
  {
    name: 'Glass Crossing',
    text: 'The road ran straight through the salt flats, where the late sun made the ground look like water. Beyond the glass towers, a flag lifted in the cold air. The courier saw the finish lights, held a steady line, and sent one last message to the crew.'
  }
];
function rng(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

export const hasPair = pair => words.some(word => word.includes(pair));

export function weakest(profile, limit = 3) {
  return Object.entries(profile)
    .filter(([pair, v]) => /^[a-z]{2}$/.test(pair) && v.n >= 2)
    .map(([pair, v]) => ({
      pair,
      errors: v.e || 0,
      ms: v.t ? Math.round(v.m / v.t) : 0,
      score: ((v.e || 0) / v.n) * 1350 + (v.t ? v.m / v.t : 0)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function makeCourse(mode, seed, targets = []) {
  if (mode === 'race') return circuits[seed].text.split(' ');
  const random = rng(seed);
  if (mode === 'precision') {
    return Array.from(
      { length: 30 },
      (_, i) => dispatches[(i + Math.floor(random() * dispatches.length)) % dispatches.length]
    )
      .join(' ')
      .split(' ');
  }
  const pools = targets
    .map(pair => words.filter(word => word.includes(pair)))
    .filter(list => list.length);
  let previous = '';
  return Array.from({ length: 550 }, (_, i) => {
    const pool = mode === 'drill' && pools.length && i % 3 !== 2 ? pools[i % pools.length] : words;
    let word = pool[Math.floor(random() * pool.length)];
    if (word === previous && pool.length > 1) word = pool[(pool.indexOf(word) + 1) % pool.length];
    previous = word;
    return word;
  });
}

export function makeRun(course, fixed = false) {
  return {
    course,
    fixed,
    splits: [],
    index: 0,
    typed: '',
    correct: 0,
    attempts: 0,
    keysCorrect: 0,
    cleanWords: 0,
    mistake: false,
    error: null,
    correctionGuard: false,
    boosts: 0,
    chain: 0,
    bestChain: 0,
    positions: [0],
    profile: {},
    lastKeyAt: null
  };
}

function trackPair(run, char, ok, ms) {
  const n = run.typed.length,
    word = run.course[run.index] ?? '';
  const pair = word.slice(n - 1, n + 1).toLowerCase();
  if (n > 0 && /^[a-z]{2}$/.test(pair)) {
    const previous = run.lastKeyAt === null ? 0 : ms - run.lastKeyAt;
    const measured = ok && previous >= 25 && previous <= 1500 && run.typed === word.slice(0, n);
    const profiles = run.sectorProfile ? [run.profile, run.sectorProfile] : [run.profile];
    for (const profile of profiles) {
      const sample = (profile[pair] ??= { n: 0, e: 0, t: 0, m: 0 });
      sample.n++;
      if (!ok) sample.e++;
      if (measured) {
        sample.t++;
        sample.m += previous;
      }
    }
  }
  run.lastKeyAt = ok && char !== ' ' ? ms : null;
}

export function enter(run, char, ms) {
  const word = run.course[run.index] ?? '';
  if (!word || !/^[\x20-\x7e]$/.test(char)) return null;
  run.attempts++;
  if (run.error) return { ok: false, blocked: true };
  const at = run.typed.length,
    expected = word[at] ?? ' ';
  const ok = char === expected;
  trackPair(run, char, ok, ms);
  if (!ok) {
    run.mistake = true;
    run.chain = 0;
    run.error = { char, expected, index: at };
    if (char !== ' ') run.typed += char;
    return { ok: false, blocked: true, newError: true };
  }
  run.keysCorrect++;
  run.correctionGuard = false;
  if (char !== ' ') run.typed += char;
  const final = run.fixed && run.index === run.course.length - 1 && run.typed === word;
  if (char !== ' ' && !final) return { ok: true };
  run.correct += word.length + (final ? 0 : 1);
  run.index++;
  if (!run.mistake) {
    run.cleanWords++;
    run.chain++;
    run.bestChain = Math.max(run.bestChain, run.chain);
  }
  const boost = !run.mistake && run.chain % 4 === 0;
  if (boost) run.boosts++;
  run.typed = '';
  run.mistake = false;
  return { ok: true, word: true, boost, finished: final };
}

export function erase(run, wholeWord = false) {
  if (wholeWord) {
    if (!run.typed && !run.error) return null;
    run.typed = '';
  } else if (run.error) {
    if (run.error.char !== ' ') run.typed = run.typed.slice(0, -1);
  } else {
    if (run.correctionGuard || !run.typed) return null;
    run.typed = run.typed.slice(0, -1);
  }
  const corrected = !!run.error;
  run.error = null;
  run.correctionGuard = corrected || run.correctionGuard;
  run.lastKeyAt = null;
  return wholeWord ? 'word' : corrected ? 'correction' : 'delete';
}

export function accepted(run) {
  const word = run.course[run.index] ?? '';
  let prefix = 0;
  while (prefix < run.typed.length && prefix < word.length && word[prefix] === run.typed[prefix])
    prefix++;
  return run.correct + prefix;
}

export function metrics(run, seconds) {
  const chars = accepted(run);
  return {
    chars,
    wpm: seconds > 0 ? Math.round((chars * 12) / seconds) : 0,
    accuracy: run.attempts ? Math.round((run.keysCorrect / run.attempts) * 100) : 0
  };
}

export function mergeProfile(a, b) {
  const result = { ...a };
  for (const [pair, v] of Object.entries(b)) {
    const old = result[pair] ?? { n: 0, e: 0, t: 0, m: 0 };
    const weight = old.n > 80 ? 0.72 : 1;
    result[pair] = {
      n: Math.round(old.n * weight) + v.n,
      e: Math.round(old.e * weight) + v.e,
      t: Math.round(old.t * weight) + v.t,
      m: Math.round(old.m * weight) + v.m
    };
  }
  return result;
}
