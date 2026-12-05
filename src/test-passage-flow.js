// test-passage-flow.js — passage presentation for the test lab:
// rendering the target text with per-character state, code highlighting
// hooks, and the flow controls (including the tab-restart preference).
import { highlightCode } from './code-syntax.js';
const states = new WeakMap();
function createState(prompt) {
  const caret = document.createElement('i');
  caret.className = 'flow-caret';
  caret.hidden = true;
  const state = {
    run: null,
    characters: [],
    typed: [],
    cursor: -1,
    pacer: -1,
    group: null,
    caret,
    top: 0
  };
  new ResizeObserver(() => follow(prompt, state, true)).observe(prompt);
  return state;
}

function follow(prompt, state, instant = false) {
  const character = state.characters[state.cursor];
  if (!character || !prompt.clientHeight) {
    state.caret.hidden = true;
    return;
  }
  state.caret.hidden = false;
  const area = prompt.getBoundingClientRect();
  const rect = character.getBoundingClientRect();
  const line = parseFloat(getComputedStyle(prompt).lineHeight) || rect.height;
  const y = rect.top - area.top + prompt.scrollTop;
  const row = Math.max(0, Math.round(y / line));
  state.caret.style.setProperty('--flow-x', rect.left - area.left + 'px');
  state.caret.style.setProperty('--flow-y', y + 'px');
  state.caret.style.setProperty('--flow-height', rect.height + 'px');
  state.caret.style.setProperty('--flow-width', Math.max(2, rect.width) + 'px');
  // Keep two progressed lines in view. Do not move backwards unless the user deletes across the window.
  const activeRow = Math.round(state.top / line);
  const nextTop =
    row >= activeRow + 2 ? (row - 1) * line : row < activeRow ? row * line : state.top;
  const top = Math.min(nextTop, Math.max(0, prompt.scrollHeight - prompt.clientHeight));
  if (instant || top !== state.top) {
    state.top = top;
    prompt.scrollTop = top;
  }
}

function resetPassageState(state, prompt, run, config, blind) {
  state.run = run;
  state.characters = [];
  state.typed = [];
  state.group = null;
  state.top = 0;
  state.blind = blind;
  state.cursor = -1;
  state.pacer = -1;
  state.syntax = config.mode === 'code' ? highlightCode(run.target.join('')) : [];
  prompt.classList.add('lab-flow-passage');
  prompt.replaceChildren(state.caret);
  prompt.scrollTop = 0;
  state.caret.hidden = true;
}

function appendGlyphs(state, prompt, run, config) {
  if (state.characters.length < run.target.length) {
    const fragment = document.createDocumentFragment();
    for (let index = state.characters.length; index < run.target.length; index++) {
      const label = run.target[index];
      const char = document.createElement('span');
      char.className = 'flow-glyph';
      char.textContent = label;
      if (state.syntax[index]) char.dataset.code = state.syntax[index];
      if (config.mode === 'code' || /\s/u.test(label)) {
        state.group = null;
        fragment.append(char);
      } else {
        if (!state.group) {
          state.group = document.createElement('span');
          state.group.className = 'flow-word';
          fragment.append(state.group);
        }
        state.group.append(char);
      }
      state.characters.push(char);
    }
    prompt.append(fragment);
  }
}

function syncGlyphStates(state, run, blind) {
  let changed = false;
  let first = 0;
  if (state.blind === blind) {
    if (state.typed === run.typed) first = run.typed.length;
    else
      while (
        first < state.typed.length &&
        first < run.typed.length &&
        state.typed[first] === run.typed[first]
      )
        first++;
  }
  for (let index = first; index < Math.max(state.typed.length, run.typed.length); index++) {
    const char = state.characters[index];
    if (!char) continue;
    const entered = run.typed[index];
    if (entered === state.typed[index] && state.blind === blind) continue;
    char.classList.toggle(
      'lab-hit',
      entered !== undefined && (blind || entered === run.target[index])
    );
    char.classList.toggle(
      'lab-error',
      entered !== undefined && !blind && entered !== run.target[index]
    );
    changed = true;
  }
  if (changed || state.typed.length !== run.typed.length) state.typed = run.typed;
  state.blind = blind;
}

export function paintTestPassage(prompt, transcript, run, config, pacer = -1) {
  let state = states.get(prompt);
  if (!state) {
    state = createState(prompt);
    states.set(prompt, state);
  }
  const fresh = state.run !== run;
  const blind = config.style === 'blind';
  const cursor = config.mode === 'zen' || run.end !== null ? -1 : run.typed.length;
  if (fresh) resetPassageState(state, prompt, run, config, blind);
  if (config.mode === 'zen') {
    if (transcript.textContent) transcript.textContent = '';
    return;
  }
  if (!run.target.length) {
    if (fresh && config.mode === 'custom') prompt.append('Your passage appears here.');
    return;
  }
  appendGlyphs(state, prompt, run, config);
  syncGlyphStates(state, run, blind);
  if (pacer !== state.pacer) {
    state.characters[state.pacer]?.classList.remove('lab-pacer');
    state.characters[pacer]?.classList.add('lab-pacer');
    state.pacer = pacer;
  }
  if (fresh || state.cursor !== cursor) {
    state.cursor = cursor;
    transcript.textContent = run.target.slice(run.typed.length, run.typed.length + 160).join('');
    follow(prompt, state, fresh);
  }
}

export function mountTestFlowControls(root) {
  const body = root.querySelector('.lab-body');
  const input = root.querySelector('#lab-input');
  const next = root.querySelector('#lab-next');
  const count = root.querySelector('[data-setting=count]');
  const group = document.createElement('div');
  group.className = 'lab-word-presets lab-presets';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Common word counts');
  for (const value of [10, 25, 50, 100]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.wordCount = String(value);
    button.textContent = String(value);
    button.addEventListener('click', () => {
      count.value = String(value);
      count.dispatchEvent(new Event('change', { bubbles: true }));
      input.focus({ preventScroll: true });
      sync();
    });
    group.append(button);
  }
  count.closest('label').before(group);
  function sync() {
    group.hidden = body.dataset.mode !== 'words';
    for (const button of group.children)
      button.setAttribute('aria-pressed', String(button.dataset.wordCount === count.value));
  }
  new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ['data-mode'] });
  count.addEventListener('change', () => queueMicrotask(sync));
  sync();
  const settings = root.querySelector('#lab-settings');
  if (settings) {
    const label = document.createElement('label');
    label.className = 'lab-restart-preference';
    label.textContent = 'Tab restart';
    const shortcut = document.createElement('select');
    for (const [value, text] of [
      ['confirm', 'Tab → Enter'],
      ['instant', 'Tab only'],
      ['off', 'Off']
    ]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      shortcut.append(option);
    }
    function read() {
      try {
        return localStorage.getItem('200wpm-tab-restart') || 'confirm';
      } catch {
        return 'confirm';
      }
    }
    shortcut.value = read();
    shortcut.addEventListener('change', () => {
      try {
        localStorage.setItem('200wpm-tab-restart', shortcut.value);
      } catch {
        /* storage unavailable or full: keep running with in-memory state */
      }
    });
    label.append(shortcut);
    settings.querySelector('.lab-options')?.append(label);
    input.addEventListener('keydown', event => {
      if (
        event.key !== 'Tab' ||
        event.shiftKey ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        next.hidden ||
        shortcut.value === 'off'
      )
        return;
      event.preventDefault();
      if (shortcut.value === 'instant') next.click();
      else next.focus({ preventScroll: true });
    });
  }
}
