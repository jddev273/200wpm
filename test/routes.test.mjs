import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ROUTES,
  ORIGIN,
  LEGACY_REDIRECTS,
  normalizePath,
  routeByPath,
  pathForTestConfig,
  pathForFoundationsLayout,
  pathForPerformanceState,
  pathForRivalsMode,
  renderSeoGuideHtml
} from '../src/routes.js';

test('every SEO route has unique path, title, description, and canonical trailing slash', () => {
  assert(ROUTES.length >= 40);
  const paths = new Set();
  const titles = new Set();
  const descs = new Set();
  for (const route of ROUTES) {
    assert.equal(route.path, normalizePath(route.path), `path ${route.path} should be normalized`);
    assert(!paths.has(route.path), `duplicate path ${route.path}`);
    assert(!titles.has(route.title), `duplicate title ${route.title}`);
    assert(!descs.has(route.description), `duplicate description on ${route.path}`);
    paths.add(route.path);
    titles.add(route.title);
    descs.add(route.description);
    assert(
      route.title.length >= 20 && route.title.length <= 75,
      `title length on ${route.path}: ${route.title.length}`
    );
    assert(
      route.description.length >= 60 && route.description.length <= 185,
      `desc length on ${route.path}: ${route.description.length}`
    );
    assert(Array.isArray(route.breadcrumbs) && route.breadcrumbs.length >= 1);
  }
});

test('route path helpers resolve to registered canonical routes', () => {
  assert.equal(pathForFoundationsLayout('qwerty'), '/foundations/');
  assert.equal(pathForFoundationsLayout('colemak'), '/foundations/colemak/');
  assert.equal(pathForFoundationsLayout('dvorak'), '/foundations/dvorak/');
  assert.equal(
    pathForTestConfig({ mode: 'time', seconds: 60, language: 'en' }),
    '/typing-test/1-minute/'
  );
  assert.equal(pathForTestConfig({ mode: 'time', seconds: 30, language: 'en' }, '/'), '/');
  assert.equal(pathForTestConfig({ mode: 'code', code: 'py' }), '/typing-test/code/python/');
  assert.equal(
    pathForTestConfig({ mode: 'time', seconds: 60, language: 'es' }),
    '/typing-test/spanish/'
  );
  assert.equal(
    pathForPerformanceState({ exercise: 'bursts', layout: 'qwerty' }),
    '/performance/speed-bursts/'
  );
  assert.equal(
    pathForPerformanceState({ exercise: 'baseline', layout: 'colemak' }),
    '/performance/colemak/'
  );
  assert.equal(pathForRivalsMode('tour'), '/rivals/');
  assert.equal(pathForRivalsMode('quick'), '/rivals/quick-race/');
  assert.equal(pathForRivalsMode('heat'), '/rivals/daily-heat/');

  for (const sample of [
    '/foundations/',
    '/foundations/colemak/',
    '/foundations/dvorak/',
    '/typing-test/1-minute/',
    '/typing-test/code/python/',
    '/typing-test/spanish/',
    '/performance/speed-bursts/',
    '/performance/colemak/',
    '/rivals/',
    '/rivals/quick-race/',
    '/rivals/daily-heat/'
  ]) {
    assert(routeByPath(sample), `expected route for ${sample}`);
  }
});

test('home page stays minimalist with no SEO guide, while subpages render valid related links', () => {
  assert.equal(renderSeoGuideHtml(routeByPath('/')), '');
  const colemakHtml = renderSeoGuideHtml(routeByPath('/foundations/colemak/'));
  assert(colemakHtml.includes('id="page-seo-guide"'));
  assert(colemakHtml.includes('Emulate on QWERTY'));
  assert(colemakHtml.includes('href="/foundations/dvorak/"'));
  for (const route of ROUTES) {
    if (!route.guide?.related) continue;
    for (const target of route.guide.related) {
      assert(routeByPath(target), `broken related link ${target} on ${route.path}`);
    }
  }
});

test('built dist contains valid HTML, canonical, and JSON-LD for all 44 routes and redirects', () => {
  const distDir = resolve('dist');
  if (!existsSync(distDir)) return;
  for (const route of ROUTES) {
    const file =
      route.path === '/'
        ? resolve(distDir, 'index.html')
        : resolve(distDir, route.path.slice(1), 'index.html');
    assert(existsSync(file), `missing built file for ${route.path}`);
    const html = readFileSync(file, 'utf8');
    assert(
      html.includes(`<link rel="canonical" href="${ORIGIN}${route.path}">`),
      `missing canonical on ${route.path}`
    );
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert(match, `missing JSON-LD on ${route.path}`);
    assert.doesNotThrow(() => JSON.parse(match[1]), `invalid JSON-LD on ${route.path}`);
  }
  for (const item of LEGACY_REDIRECTS) {
    const file = resolve(distDir, item.from.slice(1), 'index.html');
    assert(existsSync(file), `missing redirect file for ${item.from}`);
    const html = readFileSync(file, 'utf8');
    assert(html.includes('noindex'), `redirect ${item.from} should be noindex`);
    assert(html.includes(`${ORIGIN}${item.to}`), `redirect ${item.from} missing canonical target`);
  }
});
