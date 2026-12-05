// finalize-static.mjs — post-build step for the static site (npm run
// build runs it automatically via postbuild).
//
// Reads the route registry from src/routes.js and turns the Vite output
// into the deployable site: one pre-rendered HTML page per route with its
// SEO head and guide content, redirects, content-hashed asset URLs, the
// sitemap, and the Cloudflare _headers/_redirects files.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadEnv } from 'vite';
import { escapeHtml as escapeAttr } from '../src/util.js';

const viteEnv = loadEnv(process.env.NODE_ENV || 'production', process.cwd(), 'VITE_');
for (const [key, value] of Object.entries(viteEnv)) {
  if (!process.env[key] && value) process.env[key] = value;
}

const { LEGACY_REDIRECTS, ORIGIN, ROUTES, renderSeoGuideHtml } = await import('../src/routes.js');

const dist = resolve(process.argv[2] ?? 'dist');
const publicAssetsDir = resolve('public/assets');
const assetHashes = new Map();
if (existsSync(publicAssetsDir)) {
  for (const name of readdirSync(publicAssetsDir)) {
    if (!/\.(?:css|js)$/.test(name)) continue;
    const target = resolve(dist, 'assets', name);
    if (!existsSync(target)) continue;
    const hash = createHash('sha256').update(readFileSync(target)).digest('hex').slice(0, 8);
    assetHashes.set('/assets/' + name, hash);
  }
}

function stampAssets(html) {
  return html.replace(
    /(\b(?:src|href)=)(["'])(\/assets\/[^"'?]+\.(?:css|js))(?:\?[^"']*)?\2/gi,
    (match, attr, quote, path) => {
      const hash = assetHashes.get(path);
      return hash ? `${attr}${quote}${path}?v=${hash}${quote}` : match;
    }
  );
}

const scripts = [
  '/assets/site-appearance.js',
  '/assets/typing-personalization.css',
  '/assets/typing-personalization.js',
  '/assets/launch-fixes.css',
  '/assets/launch-fixes.js'
];

const footer = className =>
  '<footer class="' +
  className +
  '"><span>200 WPM · TYPING PRACTICE</span>' +
  '<nav aria-label="Site directory">' +
  '<a href="/">Typing test</a>' +
  '<a href="/typing-test/1-minute/">1-min test</a>' +
  '<a href="/typing-test/code/">Code</a>' +
  '<a href="/daily/">Daily</a>' +
  '<a href="/foundations/">Touch typing</a>' +
  '<a href="/foundations/colemak/">Colemak</a>' +
  '<a href="/foundations/dvorak/">Dvorak</a>' +
  '<a href="/performance/">Performance</a>' +
  '<a href="/rivals/">Type Rivals</a>' +
  '<a href="/about/">About</a>' +
  '<a href="/changelog/">Changelog</a>' +
  '<a href="/privacy/">Privacy</a>' +
  '<a href="/feedback/">Feedback</a>' +
  '</nav><span>Built by Johann Dowa · <a href="https://www.linkedin.com/in/johann-d">LinkedIn</a> · <a href="https://github.com/jddev273">GitHub</a> · <a href="https://github.com/jddev273/200wpm">Source</a></span></footer>';

const read = relative => readFileSync(resolve(dist, relative), 'utf8');
const write = (relative, value) => {
  const full = resolve(dist, relative);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, value);
};

function relink(html) {
  return html.replace(
    /href=(["'])(?:\.\/|\/)?(?:keyshift|type-rivals)(?:\/index\.html|\/)?(?=[#?"'])/gi,
    'href=$1/rivals/'
  );
}

function replaceFooter(html, className) {
  let added = false;
  const updated = html.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, () => {
    if (added) return '';
    added = true;
    return footer(className);
  });
  return added ? updated : updated.replace(/<\/body>/i, footer(className) + '</body>');
}

function buildJsonLd(route, picture) {
  const url = ORIGIN + route.path;
  const graph = [];
  graph.push({
    '@type': 'Person',
    name: 'Johann Dowa',
    url: ORIGIN + '/about/',
    sameAs: ['https://www.linkedin.com/in/johann-d', 'https://github.com/jddev273']
  });
  if (route.path === '/') {
    graph.push({
      '@type': 'WebSite',
      name: '200 WPM',
      url,
      description: route.description
    });
  }
  if (route.schemaType === 'VideoGame') {
    graph.push({
      '@type': 'VideoGame',
      name: route.h1 === 'Type Rivals' ? 'Type Rivals — 200 WPM' : `${route.h1} — 200 WPM`,
      url,
      description: route.description,
      image: picture,
      genre: ['Typing Game', 'Racing Game'],
      playMode: 'SinglePlayer',
      applicationCategory: 'Game',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      isPartOf: { '@type': 'WebSite', name: '200 WPM', url: ORIGIN + '/' }
    });
  } else if (route.schemaType === 'Course') {
    graph.push({
      '@type': 'Course',
      name: route.h1,
      url,
      description: route.description,
      provider: { '@type': 'Organization', name: '200 WPM', sameAs: ORIGIN + '/' },
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', category: 'Free' }
    });
  } else {
    const appNode = {
      '@type': 'WebApplication',
      name: route.path === '/' ? '200 WPM' : `${route.h1} — 200 WPM`,
      url,
      description: route.description,
      image: picture,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
    };
    if (route.path === '/') {
      appNode.featureList = [
        'Timed (15s, 30s, 60s, 120s), Words, Quotes, Code (8 languages), Numbers, Custom, and Zen typing tests',
        'Daily 60-second typing challenge with archive and shareable score cards',
        '11-lesson QWERTY, Colemak, and Dvorak touch typing courses with translucent 3D hand guide and QWERTY emulation',
        'Adaptive speed, weak-key transition, speed bursts, accuracy, rhythm, and endurance practice',
        'Monkeytype and TypeRacer history import with local backup and restore',
        'Type Rivals kart typing game with 49 progressive rivals up to 200 WPM'
      ];
    }
    graph.push(appNode);
  }

  if (route.breadcrumbs && route.breadcrumbs.length > 1) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: route.breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: ORIGIN + crumb.path
      }))
    });
  }

  if (route.guide?.faqs?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: route.guide.faqs.map(faq => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: { '@type': 'Answer', text: faq.a }
      }))
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

function applyHeadTags(page, route) {
  const race = route.app === 'rivals';
  const picture = ORIGIN + '/assets/share-' + (race ? 'rivals' : 'typing') + '.jpg';
  const type = race ? 'race' : 'practice';
  const pngAlt = race
    ? 'Type Rivals free kart typing racing game by 200 WPM'
    : '200 WPM free typing speed test and practice';
  const safeTitle = escapeAttr(route.title);
  const safeDesc = escapeAttr(route.description);

  let html = page.replace(
    /(<html)(?=\s|>)/i,
    page.includes('data-site-page=') ? '$1' : '$1 data-site-page="' + type + '"'
  );
  html = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\b[^>]*\bname=["']description["'][^>]*>/i,
      `<meta name="description" content="${safeDesc}">`
    )
    .replace(/<link\b[^>]*\brel=["'](?:canonical|icon|apple-touch-icon|manifest)["'][^>]*>/gi, '')
    .replace(/<meta\b[^>]*\b(?:property|name)=["'](?:og|twitter):[^"']+["'][^>]*>/gi, '')
    .replace(/<meta\b[^>]*\bname=["']robots["'][^>]*>/gi, '')
    .replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');

  if (!html.includes('<script src="/assets/site-appearance.js"') && !html.includes(scripts[0])) {
    html = html.replace(
      /<meta\s+charset[^>]*>/i,
      '$&<script src="/assets/site-appearance.js"></script>'
    );
  }
  const assets = ['/assets/site-appearance.css', ...scripts.slice(1)].filter(
    path => !html.includes(path) && existsSync(resolve(dist, path.slice(1)))
  );
  const includes = assets
    .map(path =>
      path.endsWith('.css')
        ? '<link rel="stylesheet" href="' + path + '">'
        : '<script src="' + path + '" defer></script>'
    )
    .join('');
  const gtmId = (process.env.VITE_GTM_ID || '').trim();
  const hasGtmMeta = /<meta\b[^>]*name=["']gtm-id["']/i.test(html);
  const analyticsMeta =
    gtmId && !hasGtmMeta ? `<meta name="gtm-id" content="${escapeAttr(gtmId)}">` : '';
  const analyticsScript =
    gtmId &&
    existsSync(resolve(dist, 'assets/analytics-gtm.js')) &&
    !/analytics-gtm\.js|googletagmanager\.com\/(?:gtm\.js|gtag\/js)/.test(html)
      ? '<script src="/assets/analytics-gtm.js" defer></script>'
      : '';
  const analytics = analyticsMeta + analyticsScript;

  const ld = buildJsonLd(route, picture);
  const meta = `<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${ORIGIN + route.path}">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/assets/200wpm.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<meta property="og:type" content="website"><meta property="og:locale" content="en_US"><meta property="og:site_name" content="200 WPM">
<meta property="og:title" content="${safeTitle}"><meta property="og:description" content="${safeDesc}">
<meta property="og:url" content="${ORIGIN + route.path}"><meta property="og:image" content="${picture}">
<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${pngAlt}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDesc}"><meta name="twitter:image" content="${picture}"><meta name="twitter:image:alt" content="${pngAlt}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
${includes}${analytics}`;
  return html.replace(/<\/head>/i, meta + '</head>');
}

function prerenderPracticeShell(template, route) {
  const track = route.state?.track ?? 'tests';
  const activeTabId =
    {
      tests: 'track-tests',
      daily: 'track-daily',
      foundations: 'track-foundations',
      advanced: 'track-performance',
      progress: 'track-progress'
    }[track] ?? 'track-tests';

  let html = template;

  // Set active nav tab in raw HTML
  for (const id of [
    'track-tests',
    'track-daily',
    'track-foundations',
    'track-performance',
    'track-progress'
  ]) {
    const isCurrent = id === activeTabId;
    html = html.replace(
      new RegExp(`(<a\\b[^>]*\\bid=["']${id}["'][^>]*)(>)`, 'i'),
      (_, open, close) => {
        const cleaned = open
          .replace(/\sclass=["'][^"']*["']/i, '')
          .replace(/\saria-pressed=["'][^"']*["']/i, '')
          .replace(/\saria-current=["'][^"']*["']/i, '');
        return `${cleaned}${isCurrent ? ' class="active" aria-pressed="true" aria-current="page"' : ' aria-pressed="false"'}${close}`;
      }
    );
  }

  // Toggle initial visible section in raw HTML for Googlebot first-pass crawlability
  const showIds = new Set(
    track === 'daily'
      ? ['daily-track']
      : track === 'foundations'
        ? ['training-intro', 'foundation-track']
        : track === 'advanced'
          ? ['performance-track']
          : track === 'progress'
            ? ['progress-track']
            : ['test-lab']
  );
  for (const secId of [
    'daily-track',
    'progress-track',
    'test-lab',
    'training-intro',
    'performance-track',
    'foundation-track'
  ]) {
    html = html.replace(
      new RegExp(`(<(?:section|div)\\b[^>]*\\bid=["']${secId}["'][^>]*)(>)`, 'i'),
      (_, open, close) => {
        const cleaned = open.replace(/\shidden\b/i, '');
        return showIds.has(secId) ? cleaned + close : cleaned + ' hidden' + close;
      }
    );
  }

  // Prerender H1 + subtitle inside the active track where helpful
  if (track === 'tests') {
    const sub = route.subtitle
      ? `<p id="lab-subtitle" class="lab-subtitle">${escapeAttr(route.subtitle)}</p>`
      : '';
    html = html.replace(
      /(<section\b[^>]*\bid=["']test-lab["'][^>]*>)[\s\S]*?(<\/section>)/i,
      `$1<header class="lab-heading"><h1 id="lab-title">${escapeAttr(route.h1)}</h1>${sub}</header>$2`
    );
  } else if (track === 'foundations') {
    html = html.replace(
      /(<h1\b[^>]*\bid=["']track-title["'][^>]*>)[\s\S]*?(<\/h1>)/i,
      `$1${escapeAttr(route.h1)}$2`
    );
    const layout = route.state?.layout || 'qwerty';
    html = html.replace(
      /(<a\b[^>]*\bdata-foundation-layout=["']([^"']+)["'][^>]*)(>)/gi,
      (_, open, val, close) => {
        const cleaned = open
          .replace(/\sclass=["'][^"']*["']/i, '')
          .replace(/\saria-current=["'][^"']*["']/i, '');
        return val === layout
          ? `${cleaned} class="active" aria-current="page"${close}`
          : `${cleaned}${close}`;
      }
    );
  } else if (track === 'advanced') {
    html = html.replace(
      /(<section\b[^>]*\bid=["']performance-track["'][^>]*>)[\s\S]*?(<\/section>)/i,
      `$1<header class="lab-heading"><h1>${escapeAttr(route.h1)}</h1>${route.subtitle ? `<p class="lab-subtitle">${escapeAttr(route.subtitle)}</p>` : ''}</header>$2`
    );
  } else if (track === 'progress') {
    html = html.replace(
      /(<section\b[^>]*\bid=["']progress-track["'][^>]*>)[\s\S]*?(<\/section>)/i,
      `$1<header class="lab-heading"><h1 id="progress-title">${escapeAttr(route.h1)}</h1>${route.subtitle ? `<p class="lab-subtitle">${escapeAttr(route.subtitle)}</p>` : ''}</header>$2`
    );
  }

  const guideHtml = renderSeoGuideHtml(route);
  html = html.replace(
    /<div\s+id=["']page-seo-guide-slot["'][^>]*>[\s\S]*?<\/div>/i,
    `<div id="page-seo-guide-slot">${guideHtml}</div>`
  );

  return stampAssets(applyHeadTags(html, route));
}

function prerenderRivalsShell(template, route) {
  const mode = route.state?.rivalsMode ?? 'tour';
  const activeTabId = mode === 'quick' ? 'arcade-tab' : mode === 'heat' ? 'heat-tab' : 'tour-tab';
  let html = template;
  for (const id of ['tour-tab', 'arcade-tab', 'heat-tab']) {
    const isCurrent = id === activeTabId;
    html = html.replace(
      new RegExp(`(<a\\b[^>]*\\bid=["']${id}["'][^>]*)(>)`, 'i'),
      (_, open, close) => {
        const cleaned = open
          .replace(/\saria-pressed=["'][^"']*["']/i, '')
          .replace(/\saria-current=["'][^"']*["']/i, '');
        return `${cleaned} aria-pressed="${isCurrent}"${isCurrent ? ' aria-current="page"' : ''}${close}`;
      }
    );
  }
  const guideHtml = renderSeoGuideHtml(route);
  html = html.replace(
    /<div\s+id=["']page-seo-guide-slot["'][^>]*>[\s\S]*?<\/div>/i,
    `<div id="page-seo-guide-slot" class="race-seo-wrap">${guideHtml}</div>`
  );
  return stampAssets(applyHeadTags(html, route));
}

function redirectHtml(target, title) {
  const abs = ORIGIN + target;
  const safeTitle = escapeAttr(title);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${safeTitle}</title><meta name="robots" content="noindex"><link rel="canonical" href="${abs}"><meta http-equiv="refresh" content="0;url=${target}"><script>location.replace(${JSON.stringify(target)}+location.search+location.hash);</script></head><body><p><a href="${target}">Continue to ${safeTitle}</a></p></body></html>`;
}

// 1. Locate & prepare Type Rivals template
const candidates = ['keyshift/index.html', 'rivals/index.html', 'type-rivals/index.html'];
const racePage = candidates
  .filter(path => existsSync(resolve(dist, path)))
  .map(read)
  .find(html => /id=["']race["']/.test(html));
if (!racePage) throw Error('Cannot locate the built Type Rivals page.');

let raceTemplate = relink(racePage)
  .replace(
    /(\b(?:src|href)=["'])(?:\/keyshift\/|\.\/)?assets\/(?=[^"']+\.(?:webp|png|jpe?g|woff2|svg)["'])/gi,
    '$1/rivals/assets/'
  )
  .replace(
    /<h1([^>]*\bclass=["'][^"']*\bgame-title\b[^"']*["'][^>]*)>\s*<\/h1>/i,
    '<h1$1>Type Rivals</h1>'
  )
  .replace(/(<div class="hero-copy">[\s\S]*?)<h1>/i, '$1<h1 aria-hidden="true">');
raceTemplate = replaceFooter(raceTemplate, 'race-site-footer');

mkdirSync(resolve(dist, 'rivals'), { recursive: true });
const raceAssets = resolve(dist, 'keyshift/assets');
if (!existsSync(raceAssets)) throw Error('Cannot locate Type Rivals artwork.');
cpSync(raceAssets, resolve(dist, 'rivals/assets'), { recursive: true });

// 2. Prepare Practice template
const homeTemplate = replaceFooter(relink(read('index.html')), 'site-footer wrap').replace(
  /(<button\b[^>]*\bid=["']toggle-hands["'][^>]*\baria-pressed=)["']false["']([^>]*>)\s*SHOW HANDS/i,
  '$1"true"$2HIDE HANDS'
);

// 3. Emit all Practice & Rivals static HTML pages
for (const route of ROUTES) {
  if (route.app === 'practice') {
    const out =
      route.path === '/' ? 'index.html' : `${route.path.replace(/^\/|\/$/g, '')}/index.html`;
    write(out, prerenderPracticeShell(homeTemplate, route));
  } else if (route.app === 'rivals') {
    const out = `${route.path.replace(/^\/|\/$/g, '')}/index.html`;
    write(out, prerenderRivalsShell(raceTemplate, route));
  }
}

// 4. Emit legacy redirect pages
for (const item of LEGACY_REDIRECTS) {
  const out = `${item.from.replace(/^\/|\/$/g, '')}/index.html`;
  write(out, stampAssets(redirectHtml(item.to, item.title)));
}

// 5. Stamp assets on static info pages
const configuredGtmId = (process.env.VITE_GTM_ID || '').trim();
const configuredEmail = (process.env.VITE_FEEDBACK_EMAIL || '').trim();
for (const page of [
  'about/index.html',
  'changelog/index.html',
  'privacy/index.html',
  'feedback/index.html'
]) {
  if (!existsSync(resolve(dist, page))) continue;
  let html = stampAssets(read(page));
  if (!configuredGtmId) {
    html = html.replace(
      /<script\b[^>]*src=["']\/assets\/analytics-gtm\.js[^"']*["'][^>]*><\/script>/gi,
      ''
    );
  } else if (!/<meta\b[^>]*name=["']gtm-id["']/i.test(html)) {
    html = html.replace(
      /<\/head>/i,
      `<meta name="gtm-id" content="${escapeAttr(configuredGtmId)}"></head>`
    );
  }
  if (configuredEmail && page === 'feedback/index.html') {
    html = html
      .replace(/feedback@200wpm\.com/g, escapeAttr(configuredEmail))
      .replace(
        /<\/head>/i,
        `<meta name="feedback-email" content="${escapeAttr(configuredEmail)}"></head>`
      );
  }
  write(page, html);
}

// 6. Auto-generate sitemap.xml from ROUTES
// No <lastmod>: per-route change dates are not tracked, and stamping the build
// date made every build rewrite the tracked public/sitemap.xml. lastmod is
// optional in the sitemap protocol, so omitting it keeps builds deterministic.
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...ROUTES.map(
    route =>
      ` <url>\n  <loc>${ORIGIN}${route.path}</loc>\n  <changefreq>${route.changefreq || 'monthly'}</changefreq>\n  <priority>${route.priority || '0.6'}</priority>\n </url>`
  ),
  '</urlset>\n'
].join('\n');
write('sitemap.xml', sitemap);
writeFileSync(resolve('public/sitemap.xml'), sitemap);

// 7. Auto-generate Cloudflare Pages _headers with must-revalidate for every HTML route
const htmlRoutes = ROUTES.map(
  r => `${r.path}\n  Cache-Control: public, max-age=0, must-revalidate`
).join('\n\n');
const headersFile = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()

${htmlRoutes}

/assets/*.js
  Cache-Control: public, max-age=31536000, immutable

/assets/*.css
  Cache-Control: public, max-age=31536000, immutable

/rivals/assets/*
  Cache-Control: public, max-age=31536000, immutable

/assets/share-*.jpg
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/assets/200wpm.svg
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/apple-touch-icon.png
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/favicon.ico
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
`;
write('_headers', headersFile);
writeFileSync(resolve('public/_headers'), headersFile);

// 8. Emit Cloudflare Pages 301 _redirects for legacy URLs
const existingRedirects = existsSync(resolve(dist, '_redirects'))
  ? read('_redirects')
      .split(/\r?\n/)
      .filter(line => {
        const [from, to, code] = line.trim().split(/\s+/);
        return (
          line.trim() &&
          !/^\/(?:keyshift|type-rivals|foundations\/qwerty)(?:\/index\.html|\/)?$/.test(from) &&
          !(from === '/*' && /^\/(?:index\.html)?$/.test(to) && code === '200')
        );
      })
  : [];
const redirectLines = [
  ...existingRedirects,
  '/foundations/qwerty /foundations/ 301',
  '/foundations/qwerty/ /foundations/ 301'
];
write('_redirects', redirectLines.join('\n') + '\n');

console.log(
  `Finalized ${ROUTES.length} static SEO routes, ${LEGACY_REDIRECTS.length} redirects, sitemap.xml, and _headers.`
);
