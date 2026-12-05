import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  foundationStages,
  makeFoundationRounds,
  recordFoundationLesson,
  foundationReviews,
  showFoundationResult,
  focusFoundationAction
} from '../src/foundations.js';
import {
  emulateKeyEvent,
  fingerInfoForKey,
  layoutSpec,
  normalizeLayout,
  shiftMapFor
} from '../src/keyboard-layout.js';
import {
  ORIGIN,
  normalizePath,
  routeByPath,
  pathForTestConfig,
  pathForFoundationsLayout,
  pathForPerformanceState,
  renderSeoGuideHtml
} from '../src/routes.js';
import { JSDOM } from 'jsdom';
import { initTestLab } from '../src/test-lab.js';
import { initPerformance } from '../src/performance/view.js';

function trainer(t) {
  const dom = new JSDOM(fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), {
    url: 'https://typing.example',
    pretendToBeVisual: true
  });
  const { window } = dom;
  const { document } = window;
  const focusCalls = [];
  const timers = new Map();
  let clock = 1000;
  let nextTimer = 1;
  const globals = {
    window,
    document,
    localStorage: window.localStorage,
    MutationObserver: window.MutationObserver,
    ResizeObserver:
      window.ResizeObserver ||
      class {
        observe() {
          /* test double: jsdom has no layout to observe */
        }
        unobserve() {
          /* test double */
        }
        disconnect() {
          /* test double */
        }
      },
    Option: window.Option,
    Event: window.Event,
    KeyboardEvent: window.KeyboardEvent,
    URL: window.URL,
    HTMLElement: window.HTMLElement,
    requestAnimationFrame: window.requestAnimationFrame,
    cancelAnimationFrame: window.cancelAnimationFrame,
    performance: { now: () => clock },
    setInterval: fn => {
      const id = nextTimer++;
      timers.set(id, fn);
      return id;
    },
    clearInterval: id => timers.delete(id)
  };
  const previous = Object.fromEntries(Object.keys(globals).map(key => [key, globalThis[key]]));
  Object.assign(globalThis, globals);
  t.after(() => {
    dom.window.close();
    Object.assign(globalThis, previous);
  });
  const nativeFocus = window.HTMLElement.prototype.focus;
  window.HTMLElement.prototype.focus = function (options) {
    focusCalls.push({ id: this.id, options });
    return nativeFocus.call(this, options);
  };
  window.HTMLElement.prototype.scrollIntoView = function () {
    /* test double: jsdom does not implement scrolling */
  };
  const guide = {
    setTarget() {
      /* test double for the keyboard guide */
    },
    setHandsVisible() {
      /* test double for the keyboard guide */
    }
  };
  const context = vm.createContext({
    ...globals,
    fixturePerformance: initPerformance,
    initTestLab,
    foundationStages,
    makeFoundationRounds,
    recordFoundationLesson,
    foundationReviews,
    showFoundationResult,
    focusFoundationAction,
    emulateKeyEvent,
    fingerInfoForKey,
    layoutSpec,
    normalizeLayout,
    shiftMapFor,
    ORIGIN,
    normalizePath,
    routeByPath,
    pathForTestConfig,
    pathForFoundationsLayout,
    pathForPerformanceState,
    renderSeoGuideHtml,
    console,
    Date,
    Math,
    guide
  });
  const source = fs
    .readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
    .replace(/^import\s+['"][^'"]+['"];\r?\n|^import\s+[\s\S]*?\bfrom\s+['"][^'"]+['"];\r?\n/gm, '')
    .replace(/let\s+keyboardGuide\s*=\s*null([,;])/, 'let keyboardGuide = guide$1')
    .replace("import('./daily.js')", 'Promise.resolve()')
    .replace(
      "import('./performance/entry.js')",
      'Promise.resolve({initPerformance: fixturePerformance})'
    );
  vm.runInContext(source, context);
  const $ = selector => document.querySelector(selector),
    click = selector => $(selector).click();
  const type = (input, text) => {
    input.value += text;
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  const finishPerformance = duration => {
    const input = $('#perf-input');
    input.focus();
    focusCalls.length = 0;
    clock += 1000;
    type(input, $('#perf-text').textContent.slice(0, 40));
    clock += duration * 1000;
    for (const tick of [...timers.values()]) tick();
  };
  const finishFoundationRound = () =>
    type($('#typing-input'), $('#text-display').textContent.slice($('#typing-input').value.length));
  return { $, click, type, finishPerformance, finishFoundationRound, focusCalls, window, document };
}

test('Tab and Shift+Tab leave foundation input without restarting the lesson', t => {
  const { $, click, type, window, focusCalls } = trainer(t);
  click('#track-foundations');
  const input = $('#typing-input');
  input.focus();
  type(input, $('#text-display').textContent[0]);
  const before = input.value,
    text = $('#text-display').textContent;
  focusCalls.length = 0;
  for (const shiftKey of [false, true]) {
    const event = new window.KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey,
      bubbles: true,
      cancelable: true
    });
    input.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false);
    assert.equal(input.value, before);
    assert.equal($('#text-display').textContent, text);
  }
  assert.equal(focusCalls.length, 0);
});

test('performance completion and continuing a drill focus controls without scrolling', async t => {
  const { $, click, finishPerformance, focusCalls } = trainer(t);
  click('#track-performance');
  await new Promise(setImmediate);
  finishPerformance(60);
  assert.equal($('#perf-result').hidden, false);
  assert.deepEqual(focusCalls.at(-1), { id: 'perf-result', options: { preventScroll: true } });
  click('[data-exercise="patterns"]');
  finishPerformance(20);
  assert.deepEqual(focusCalls.at(-1), { id: 'perf-result', options: { preventScroll: true } });
  click('#perf-next');
  assert.equal($('#perf-input').disabled, false);
  assert.deepEqual(focusCalls.at(-1), { id: 'perf-input', options: { preventScroll: true } });
});

test('foundation round and lesson completion preserve the viewport when moving focus', t => {
  const { $, click, finishFoundationRound, focusCalls } = trainer(t);
  click('#track-foundations');
  for (let round = 0; round < 3; round++) {
    finishFoundationRound();
    assert.equal(focusCalls.at(-1).id, round < 2 ? 'next-round' : 'next-lesson');
    assert.equal(focusCalls.at(-1).options.preventScroll, true);
    if (round < 2) {
      click('#next-round');
      assert.equal(focusCalls.at(-1).id, 'typing-input');
      assert.equal(focusCalls.at(-1).options.preventScroll, true);
    }
  }
  assert.equal($('#result').hidden, false);
});

test('the typing test is the front door and the daily and training tracks remain reachable', t => {
  const { $, click, window } = trainer(t);
  assert.equal($('#test-lab').hidden, false);
  assert.equal($('#daily-track').hidden, true);
  assert.equal($('#performance-track').hidden, true);
  click('#track-performance');
  assert.equal(window.location.pathname, '/performance/');
  assert.equal($('#daily-track').hidden, true);
  assert.equal($('#performance-track').hidden, false);
  click('#track-daily');
  assert.equal(window.location.pathname, '/daily/');
  assert.equal($('#daily-track').hidden, false);
});

test('Typing Tests opens from the homepage, runs custom text, and allows retries', t => {
  const { $, click, type, window } = trainer(t);
  click('#track-tests');
  assert.equal($('#test-lab').hidden, false);
  assert.equal(window.location.hash, '');
  click('[data-lab-mode=custom]');
  const passage = $('#lab-custom');
  passage.value = 'hello world';
  passage.dispatchEvent(new window.Event('input', { bubbles: true }));
  type($('#lab-input'), 'hello world');
  assert.equal($('#lab-result').hidden, false);
  assert.equal($('#lab-input').disabled, true);
  click('#lab-retry');
  assert.equal($('#lab-input').disabled, false);
  assert.equal($('#lab-prompt').textContent, 'hello world');
  click('#track-daily');
  assert.equal($('#test-lab').hidden, true);
});

test('browsing advanced foundation lessons does not record mastery or unlock the course order', t => {
  const { $, click, window } = trainer(t);
  click('#track-foundations');
  const lesson = () => $('#lesson-list button:last-child');
  assert.equal(lesson().disabled, true);
  click('#browse-lessons');
  assert.equal(lesson().disabled, false);
  lesson().click();
  assert.match($('#lesson-title').textContent, /Numbers and symbols/);
  assert.equal($('#course-count').textContent, '0 / 11');
  assert.equal(window.localStorage.getItem('fortyfive-course-v1'), null);
  click('#browse-lessons');
  assert.equal(lesson().disabled, true);
  assert.match($('#lesson-title').textContent, /Find F and J/);
});
