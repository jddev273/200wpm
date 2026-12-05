# Architecture

200 WPM is a local-first static web app: vanilla ES modules, native Web APIs, and Vite. There is no backend, no database, and no third-party runtime JavaScript — all state lives in the visitor's browser.

## Entry points and routing

Vite builds two HTML entry points (see `vite.config.js`):

| Entry      | Source                | Serves                                |
| ---------- | --------------------- | ------------------------------------- |
| `home`     | `index.html`          | The practice app (all non-game pages) |
| `keyshift` | `keyshift/index.html` | Type Rivals, served at `/rivals/`     |

`src/routes.js` is the single source of truth for routing. Its `ROUTES` table (44 routes) defines each path's app, SEO title/description, breadcrumbs, JSON-LD schema type, and the app state that route boots with. It also exports `LEGACY_REDIRECTS` (3 redirects), path builders (`pathForTestConfig`, `pathForFoundationsLayout`, `pathForPerformanceState`, `pathForRivalsMode`), and `renderSeoGuideHtml`, which the build pipeline uses to pre-render crawlable guide content per route.

In development, a small Vite plugin in `vite.config.js` rewrites clean URLs to the right entry point (`practice` routes → `index.html`, `rivals` routes → `keyshift/index.html`). In production the same mapping is produced as real static files by the finalize step (below).

## Module map

### Practice app (`src/`)

- `src/main.js` — App bootstrap and orchestration: reads the boot route, wires the Foundations course, layout selection (QWERTY / Colemak / Dvorak) and layout emulation, and initializes the test lab.
- `src/test-lab.js` + `src/test-lab-engine.js` — The typing test UI and its pure engine. The engine (`test-lab-engine.js`) owns test configuration (`labConfig`), text generation (`labText`), and scoring identity; it is deliberately free of DOM code so it can be unit-tested directly.
- `src/test-passage-flow.js` — Stationary DOM passage rendering: pre-rendered character `<span>` nodes, smooth scrolling driven by `ResizeObserver` + `MutationObserver` line tracking, no DOM-tree rebuilds mid-typing.
- `src/test-insights.js` — Post-test results: per-second WPM chart data and keystroke timing analysis.
- `src/daily.js` + `src/daily-data.js` — The Daily Test: a deterministic, UTC-pinned 60-second passage with local streak tracking and shareable challenge URLs.
- `src/foundations.js` — The 11-lesson touch-typing curriculum data and progression for all three layouts.
- `src/keyboard3d.js`, `src/keyboard-palette.js`, `src/keyboard-layout.js`, `src/hand-kinematics.js` — The on-demand Canvas 2D keyboard and translucent animated hand guide, its day/night palettes and per-key color selection, layout specifications and key emulation, and hand-motion kinematics. When Canvas is unavailable, `keyboard3d.js` returns a named null implementation (`createNullKeyboardGuide`) with the same API so the rest of the app never branches on it.
- `src/share-card.js` — Client-side Canvas PNG scorecard generation (Copy card, Save PNG, Web Share / X). No server rendering.
- `src/util.js` — Shared pure helpers (HTML escaping, the median variants, clamp) imported by the runtime, Type Rivals, `vite.config.js` and `scripts/finalize-static.mjs`, so no file keeps a private copy.
- `src/progress-data.js` + `src/progress-view.js` — History storage, SHA-256 checksummed JSON backup export/import (`restoreBackup`, `progressSnapshot`), and Monkeytype / TypeRacer import (`parseExternal`, `mergeImported`).
- `src/quote-library.js`, `src/code-syntax.js`, `src/benchmark-words.js`, `src/typing-rules.js`, `src/prompt-preferences.js`, `src/preferences-entry.js` — Quote corpus access, code-mode syntax handling, word lists, error-rule definitions (Stop / Expert / Master), and user prompt preferences.

### Performance coach (`src/performance/`)

- `entry.js` — Two-line barrel: imports the stylesheet and re-exports `initPerformance` from `view.js`.
- `engine.js` — Measurement: keystroke alignment statistics, median-based timing, weakness pattern ranking (`rankPatterns`), pattern merging, and benchmarking.
- `learner.js` — The learner model: retention review scheduling (`reviewIntervals` = 1, 3, 7, 14, 30 days), intervention selection, drill/transfer bookkeeping, and pace targets.
- `adaptation.js` + `alignment.js` — Drill adaptation and keystroke-to-target alignment diagnostics.
- `corpus.js` + `content.js` — The practice and assessment sentence corpora (1,536 + 1,536). The two pools are disjoint by design: drills are generated from the practice pool, and progress is measured only against the assessment pool, so scores cannot be inflated by memorizing drill text.
- `backup.js` — Export/import of Performance state: schema validation (`validatePerformance`, including prototype-pollution key rejection), SHA-256 checksums, and rollback to the previous records if a write fails.
- `state.js` — The persisted-state contract: `defaultPerformanceState`, the pure `parsePerformanceState` migration for older record versions, and `loadPerformanceState`, the only Performance code that reads the `fortyfive-performance-v1` record.
- `view-format.js` — Pure display formatting for the view (speeds, text-kind labels, session diagnosis HTML), unit-tested directly.
- `view.js` — The Performance page UI shell: page structure, exercise flow and rendering, over the modules above.
- `layouts.js` — Layout-specific data for the coach.

### Type Rivals (`keyshift/`)

- `game.js` — Game loop and race orchestration shell.
- `format.js` + `storage.js` — Pure display formatting (race clock, key labels, error prompts, asset paths) and the guarded `keyshift-`-prefixed localStorage records.
- `engine.js` — Core race/typing mechanics.
- `competition.js` — Rival definitions and pacing (`rivalsFor`, `rivalProgress`), ghost replay sampling, and bounded serialization of race replays into `#ghost=` / `#duel=` URL fragments (`encodeChallenge` / `decodeChallenge`).
- `tour.js` — The 49-rival progression and circuit tour, with smooth rival velocity curves.
- `racecraft.js` — Word-boundary split/sector telemetry.
- `scene.js` + `kart-art.js` — Canvas track rendering and kart artwork.
- `guest-drivers.js` — Guest/AI driver behaviour.

Static art (rival portraits, circuit backdrops, fonts) lives under `public/keyshift/assets/`.

### Static pages (`public/`)

Hand-written static pages (`about/`, `changelog/`, `privacy/`, `feedback/`, `404.html`) and shared assets (`public/assets/`: literary corpus, text sources, site scripts and styles) are copied by Vite into `dist/` and then stamped by the finalize step.

## Data and persistence

Everything is stored client-side in `localStorage`; nothing is sent to a server.

- Foundations keeps per-layout state under keys derived from the layout (e.g. `200wpm-foundations-layout`, `200wpm-emulate-layout`, plus per-layout course/fluency key builders in `src/main.js` and `src/foundations.js`).
- Performance state is stored as a single JSON record under `fortyfive-performance-v1` and is validated on import by `src/performance/backup.js`.
- Type Rivals prefixes its keys with `keyshift-` (see `keyshift/storage.js`).
- Backups are plain JSON with a SHA-256 checksum, exported and imported from the Progress page (`src/progress-data.js`), so a user's history is portable and verifiable without an account.

## Build and deployment

```text
npm run build
  └─ vite build            → dist/ (bundled home + keyshift entries, public/ copied)
  └─ postbuild: node scripts/finalize-static.mjs
       ├─ pre-renders one static HTML file per route in ROUTES (44 routes),
       │  each with its SEO guide HTML, meta, and JSON-LD
       ├─ emits the 3 legacy redirect pages
       ├─ stamps hashed asset URLs (?v=<sha256-8>) on bundled and static pages
       ├─ injects optional GTM / feedback-email config from env (both off by default)
       ├─ generates sitemap.xml (loc / changefreq / priority per route)
       ├─ generates Cloudflare Pages _headers (security headers, per-route
       │  Cache-Control: must-revalidate)
       └─ emits _redirects (301s for legacy URLs)
```

`dist/` is the deploy artifact. It is hosted as a static site on Cloudflare Pages at [200wpm.com](https://200wpm.com) — no server code runs in production. The generated `public/sitemap.xml` in the repo is refreshed by the finalize step from the same route table, so it never drifts from the routes the build actually emits. It deliberately carries no `<lastmod>` — per-route change dates are not tracked, and a build-date stamp would make every build dirty the tracked file.

Optional configuration is via the three variables in [`.env.example`](../.env.example) (`VITE_SITE_ORIGIN`, `VITE_GTM_ID`, `VITE_FEEDBACK_EMAIL`); the app runs fully without any of them.

## Tests

Tests live in `test/` and run on Node's built-in test runner (`node --test`), with `test/css-loader.mjs` stubbing CSS imports and jsdom providing a DOM for UI tests:

```bash
npm test          # 127 tests: unit, JSDOM UI, and built-route checks
npm run verify    # lint → format:check → build → test (same as CI)
```

- **Unit** — engines and pure logic: test-lab engine, performance engine/learner/adaptation/alignment, performance state parsing and view formatting, corpus integrity, daily determinism, foundations, hand kinematics, share cards, progress import/backup, the shared utilities and keyboard palette, and the KeyShift competition/racecraft/tour/format/storage modules.
- **UI (JSDOM)** — `test/ui.test.mjs` boots the app against a DOM and exercises real interactions.
- **Built routes** — `test/routes.test.mjs` validates the route table and the built output (routes, redirects, sitemap consistency).

CI (`.github/workflows/ci.yml`) runs the same `verify` steps on Node 20 and 22 for every push and pull request to `main`.
