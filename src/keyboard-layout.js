// keyboard-layout.js — keyboard layout data and fingering rules for
// QWERTY, Dvorak and Colemak: key geometry, shift maps, finger groups,
// home keys and key-event emulation between layouts.
const PHYSICAL_NUM_CODES = [
  'Backquote',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit8',
  'Digit9',
  'Digit0',
  'Minus',
  'Equal'
];
const PHYSICAL_TOP_CODES = [
  'KeyQ',
  'KeyW',
  'KeyE',
  'KeyR',
  'KeyT',
  'KeyY',
  'KeyU',
  'KeyI',
  'KeyO',
  'KeyP',
  'BracketLeft',
  'BracketRight',
  'Backslash'
];
const PHYSICAL_HOME_CODES = [
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyF',
  'KeyG',
  'KeyH',
  'KeyJ',
  'KeyK',
  'KeyL',
  'Semicolon',
  'Quote'
];
const PHYSICAL_BOT_CODES = [
  'KeyZ',
  'KeyX',
  'KeyC',
  'KeyV',
  'KeyB',
  'KeyN',
  'KeyM',
  'Comma',
  'Period',
  'Slash'
];

const NUM_FINGERS = [0, 0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7, 7];
const TOP_FINGERS = [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7, 7, 7];
const HOME_FINGERS = [0, 1, 2, 3, 3, 4, 4, 5, 6, 7, 7];
const BOT_FINGERS = [0, 1, 2, 3, 3, 4, 4, 5, 6, 7];

const FINGER_NAMES = [
  ['left pinky', 'left'],
  ['left ring finger', 'left'],
  ['left middle finger', 'left'],
  ['left index finger', 'left'],
  ['right index finger', 'right'],
  ['right middle finger', 'right'],
  ['right ring finger', 'right'],
  ['right pinky', 'right']
];

const LAYOUT_SPECS = {
  qwerty: {
    id: 'qwerty',
    name: 'QWERTY',
    num: '`1234567890-=',
    numS: '~!@#$%^&*()_+',
    top: 'qwertyuiop[]\\',
    topS: 'QWERTYUIOP{}|',
    home: "asdfghjkl;'",
    homeS: 'ASDFGHJKL:"',
    bot: 'zxcvbnm,./',
    botS: 'ZXCVBNM<>?',
    homeFingers: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'],
    anchors: ['f', 'j'],
    homeLabel: 'ASDF · JKL;'
  },
  colemak: {
    id: 'colemak',
    name: 'Colemak',
    num: '`1234567890-=',
    numS: '~!@#$%^&*()_+',
    top: 'qwfpgjluy;[]\\',
    topS: 'QWFPGJLUY:{}|',
    home: "arstdhneio'",
    homeS: 'ARSTDHNEIO"',
    bot: 'zxcvbkm,./',
    botS: 'ZXCVBKM<>?',
    homeFingers: ['a', 'r', 's', 't', 'n', 'e', 'i', 'o'],
    anchors: ['t', 'n'],
    homeLabel: 'ARST · NEIO'
  },
  dvorak: {
    id: 'dvorak',
    name: 'Dvorak',
    num: '`1234567890[]',
    numS: '~!@#$%^&*(){}',
    top: "',.pyfgcrl/=\\",
    topS: '"<>PYFGCRL?+|',
    home: 'aoeuidhtns-',
    homeS: 'AOEUIDHTNS_',
    bot: ';qjkxbmwvz',
    botS: ':QJKXBMWVZ',
    homeFingers: ['a', 'o', 'e', 'u', 'h', 't', 'n', 's'],
    anchors: ['u', 'h'],
    homeLabel: 'AOEU · HTNS'
  }
};

export function normalizeLayout(layout = 'qwerty') {
  return Object.hasOwn(LAYOUT_SPECS, layout) ? layout : 'qwerty';
}

export function layoutSpec(layout = 'qwerty') {
  return LAYOUT_SPECS[normalizeLayout(layout)];
}

export function shiftMapFor(layout = 'qwerty') {
  const spec = layoutSpec(layout);
  const map = {};
  const pairs = [
    [spec.num, spec.numS],
    [spec.top, spec.topS],
    [spec.home, spec.homeS],
    [spec.bot, spec.botS]
  ];
  for (const [base, shifted] of pairs) {
    for (let i = 0; i < base.length; i++) {
      if (shifted[i] !== base[i].toUpperCase()) map[shifted[i]] = base[i];
    }
  }
  return map;
}

export function fingerGroupsFor(layout = 'qwerty') {
  const spec = layoutSpec(layout);
  const buckets = Array.from({ length: 8 }, () => '');
  const assign = (chars, fingers) => {
    for (let i = 0; i < chars.length; i++) buckets[fingers[i]] += chars[i];
  };
  assign(spec.num, NUM_FINGERS);
  assign(spec.top, TOP_FINGERS);
  assign(spec.home, HOME_FINGERS);
  assign(spec.bot, BOT_FINGERS);
  return buckets.map((keys, i) => ({
    keys,
    home: spec.homeFingers[i],
    hand: FINGER_NAMES[i][1],
    name: FINGER_NAMES[i][0]
  }));
}

export const fingerGroups = fingerGroupsFor('qwerty');

export function homeKeysFor(layout = 'qwerty') {
  const spec = layoutSpec(layout);
  return [...spec.homeFingers, ' ', ' '];
}

export function fingerIndexForKey(key, layout = 'qwerty') {
  if (!key) return -1;
  if (key === ' ') return 9;
  const shiftMap = shiftMapFor(layout);
  const base = shiftMap[key] || key.toLowerCase();
  const groups = fingerGroupsFor(layout);
  return groups.findIndex(group => group.keys.includes(base));
}

export function fingerInfoForKey(key, layout = 'qwerty') {
  if (!key) return { finger: '', home: '', hand: null, index: -1 };
  if (key === ' ') return { finger: 'either thumb', home: 'SPACE', hand: null, index: 9 };
  const idx = fingerIndexForKey(key, layout);
  const groups = fingerGroupsFor(layout);
  const group = idx >= 0 ? groups[idx] : null;
  return {
    finger: group?.name || 'appropriate finger',
    home: group ? group.home.toUpperCase() : 'home row',
    hand: group?.hand || null,
    index: idx
  };
}

export function shiftHandForKeyInLayout(key, layout = 'qwerty') {
  if (!key) return null;
  const shiftMap = shiftMapFor(layout);
  const shifted = /[A-Z]/.test(key) || key in shiftMap;
  if (!shifted) return null;
  const id = fingerIndexForKey(key, layout);
  if (id >= 0 && id <= 3) return 'right';
  if (id >= 4 && id <= 7) return 'left';
  return null;
}

const CODE_MAPS = {};
function codeMapFor(layout) {
  const id = normalizeLayout(layout);
  if (CODE_MAPS[id]) return CODE_MAPS[id];
  const spec = LAYOUT_SPECS[id];
  const map = {};
  const addRow = (codes, unshifted, shifted) => {
    for (let i = 0; i < codes.length; i++) map[codes[i]] = [unshifted[i], shifted[i]];
  };
  addRow(PHYSICAL_NUM_CODES, spec.num, spec.numS);
  addRow(PHYSICAL_TOP_CODES, spec.top, spec.topS);
  addRow(PHYSICAL_HOME_CODES, spec.home, spec.homeS);
  addRow(PHYSICAL_BOT_CODES, spec.bot, spec.botS);
  CODE_MAPS[id] = map;
  return map;
}

export function emulateKeyEvent(event, layout = 'qwerty') {
  const id = normalizeLayout(layout);
  if (id === 'qwerty' || !event) return null;
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  const pair = codeMapFor(id)[event.code];
  if (!pair) return null;
  const caps =
    typeof event.getModifierState === 'function'
      ? event.getModifierState('CapsLock')
      : Boolean(event.capsLock);
  const shifted = Boolean(event.shiftKey);
  const base = pair[0];
  if (/[a-z]/.test(base)) return shifted !== caps ? pair[1] : pair[0];
  return shifted ? pair[1] : pair[0];
}

export function keyboardLayout(layout = 'qwerty') {
  const spec = layoutSpec(layout);
  const keys = [];
  const labelFor = ch => (/[a-z]/.test(ch) ? ch.toUpperCase() : ch);
  const add = (key, label, x, z, width = 1, id = null) =>
    keys.push({
      key,
      label,
      x,
      z,
      width,
      id,
      anchor: Boolean(key && spec.anchors.includes(key))
    });

  [...spec.top.slice(0, 10)].forEach((key, i) => add(key, labelFor(key), (i - 4.5) * 1.06, -1.08));
  [...spec.home.slice(0, 10)].forEach((key, i) =>
    add(key, labelFor(key), (i - 4.5) * 1.06 + 0.25, 0)
  );
  [...spec.bot.slice(0, 9)].forEach((key, i) =>
    add(key, labelFor(key), (i - 4) * 1.06 + 0.55, 1.08)
  );
  [...spec.num].forEach((key, i) => add(key, labelFor(key), -6.36 + i * 1.06, -2.16));
  add(null, 'delete', 7.72, -2.16, 1.58);
  add(null, 'tab', -6.27, -1.08, 1.81);
  add(spec.top[10], labelFor(spec.top[10]), 5.83, -1.08);
  add(spec.top[11], labelFor(spec.top[11]), 6.89, -1.08);
  add(spec.top[12], labelFor(spec.top[12]), 7.95, -1.08);
  add(null, 'caps', -6.14, 0, 2.07);
  add(spec.home[10], labelFor(spec.home[10]), 6.08, 0);
  add(null, 'return', 7.59, 0, 1.9);
  add(null, 'shift', -5.88, 1.08, 2.59, 'shift-left');
  add(spec.bot[9], labelFor(spec.bot[9]), 5.85, 1.08);
  add(null, 'shift', 7.34, 1.08, 1.85, 'shift-right');
  add(null, 'ctrl', -6.5, 2.16, 1.33);
  add(null, 'fn', -5.08, 2.16, 1.33);
  add(null, 'alt', -3.66, 2.16, 1.33);
  add(' ', 'space', 0.2, 2.16, 6.22);
  add(null, 'alt', 4.06, 2.16, 1.33);
  add(null, 'fn', 5.48, 2.16, 1.33);
  add(null, 'ctrl', 7.03, 2.16, 1.6);
  return keys;
}
