# 200 WPM

**Live App:** [200wpm.com](https://200wpm.com)

[![CI](https://github.com/jddev273/200wpm/actions/workflows/ci.yml/badge.svg)](https://github.com/jddev273/200wpm/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-233d2d.svg)](LICENSE)
[![Node.js >= 20.19](https://img.shields.io/badge/node-%3E%3D20.19.0-3e6230.svg)](.nvmrc)
[![Vite](https://img.shields.io/badge/bundled%20with-Vite%207-646cff.svg)](vite.config.js)
[![Zero Runtime Deps](https://img.shields.io/badge/runtime%20deps-0-233d2d.svg)](package.json)

A local-first, zero-signup typing speed test, guided touch-typing trainer, adaptive practice engine, and kart typing game built with vanilla ES modules, native Web APIs, and Vite (zero third-party runtime JS dependencies).

## Feature Tour

| Typing Tests & Keystroke Heatmap (`/`)                                                                | Foundations — Frosted-Glass Hands (`/foundations/`)                                          |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![200 WPM live results, per-second WPM chart, and keystroke timing heatmap](docs/results-heatmap.png) | ![Foundations touch typing with translucent frosted-glass hands](docs/foundations-hands.png) |

| Code Mode in Night Theme (`/typing-test/code/typescript/`)             | Type Rivals — Mid-Race Boost (`/rivals/`)                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![TypeScript code typing test in Night mode](docs/code-night-mode.png) | ![Type Rivals racing down Sunbreak Coast with Boost active](docs/type-rivals-race.png) |

| Typing Test Front Door (`/`)                           | Adaptive Performance Coach (`/performance/`)                                     |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| ![200 WPM typing test interface](docs/typing-test.png) | ![Adaptive performance plan and live typing console](docs/performance-coach.png) |

### Gameplay Video

<!-- YOUTUBE_VIDEO_LINK: replace the URL below once uploaded -->

[![Watch 200 WPM & Type Rivals Gameplay Demo](docs/gameplay-thumbnail.png)](https://200wpm.com/rivals/)

---

## Features

- **Typing Tests (`/`)** — Timed (`15s`, `30s`, `60s`, `120s`, custom), Words, Quotes (1,892 public-domain excerpts + searchable quote browser), Code (`JavaScript`, `TypeScript`, `Python`, `Rust`, `Go`, `C++`, `SQL`, `HTML`), Numbers, Custom, and Zen modes across 6 languages, with `Stop`, `Expert`, and `Master` error rules.
- **Daily Test (`/daily/`)** — Deterministic UTC-pinned 60-second daily passage with local streak tracking and shareable challenge URLs.
- **Foundations (`/foundations/`)** — 11-lesson touch-typing curriculum for **QWERTY**, **Colemak**, and **Dvorak** (with optional in-browser QWERTY key emulation) and a toggleable translucent **HTML5 Canvas hand guide**.
- **Performance (`/performance/`)** — Adaptive typing coach with disjoint practice vs. assessment corpora (1,536 practice + 1,536 assessment sentences), bigram/trigram/capitalization weakness ranking, targeted interventions (precision, chunking, rhythm), and delayed retention reviews (1, 3, 7, 14, and 30 days).
- **Type Rivals (`/rivals/`, source in `keyshift/`)** — Kart typing game featuring 49 progressive AI rivals (`12` to `200 WPM`), 4 circuit themes, sector split telemetry, Pit Drills, Daily Heat, and shareable URL-hash ghost duels.
- **Progress & Backups (`/progress/`)** — Local browser persistence with SHA-256 checksummed JSON export/import and history importers for **Monkeytype** (CSV/JSON) and **TypeRacer** (CSV/JSON).

---

## Architecture & Engineering Highlights

- **Exact Deadline & Keystroke Telemetry (`src/test-lab-engine.js`, `src/performance/engine.js`)** — Uses monotonic `performance.now()` timestamps, clamps timed tests at the exact deadline even when `setInterval` ticks arrive late, separates error-recovery intervals from clean transition medians, and isolates assessment pools from practice drills.
- **Stationary DOM Passage Rendering (`src/test-passage-flow.js`)** — Reuses pre-rendered character `<span>` nodes and scrolls smoothly via `ResizeObserver` + `MutationObserver` line tracking without re-creating DOM trees mid-typing.
- **On-Demand Canvas Hand & Keyboard Guide (`src/keyboard3d.js`)** — Lazy-loads a custom HTML5 Canvas 2D keyboard and translucent animated hand overlay with synthesized Web Audio feedback and opposite-hand `Shift` cues.
- **Client-Side Canvas Scorecards (`src/share-card.js`)** — Generates crisp, shareable PNG trophy cards (`Copy card`, `Save PNG`, Web Share / X) entirely on an HTML5 `<canvas>` with zero server rendering.
- **Type Rivals Racecraft & Ghost Serialization (`keyshift/`)** — Models smooth rival velocity curves (`keyshift/tour.js`), splits runs on word boundaries (`keyshift/racecraft.js`), and serializes bounded monotonic race replays into `#ghost=` / `#duel=` URL fragments (`keyshift/competition.js`).
- **Static Multi-Route SEO Pre-Rendering (`scripts/finalize-static.mjs`)** — Post-build pipeline that generates 44 crawlable static HTML routes, 3 legacy redirects, per-route JSON-LD schemas, hashed asset cache-busting, `sitemap.xml`, `_headers`, and `_redirects` for zero-backend static hosting.

---

## Quick Start

Requires **Node.js `>= 20.19.0`**. [`.nvmrc`](.nvmrc) pins Node 22 for local development; CI verifies both Node 20 and Node 22.

```bash
git clone https://github.com/jddev273/200wpm.git
cd 200wpm
npm install
npm run dev
```

Open the local URL printed by Vite (no database, API keys, or environment variables required).

### Scripts

| Command                | Purpose                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `npm run dev`          | Start Vite dev server with clean-URL route rewrites                                  |
| `npm run build`        | Build Vite production bundles (`dist/`) and pre-render all 44 static SEO routes      |
| `npm run preview`      | Serve the built `dist/` bundle locally                                               |
| `npm test`             | Run all 127 unit, UI (JSDOM), and built-route tests via Node's test runner           |
| `npm run lint`         | Run ESLint across `src/`, `keyshift/`, `scripts/`, `test/`, and `public/assets/*.js` |
| `npm run format:check` | Verify Prettier formatting                                                           |
| `npm run verify`       | Run `lint` → `format:check` → `build` → `test` (matches CI)                          |

### Environment Variables

All environment variables are optional and documented in [`.env.example`](.env.example). Analytics (`VITE_GTM_ID`) are **disabled by default** in local development and open-source builds.

---

## Project Structure

```text
200wpm/
├── CHANGELOG.md                # Release history (Keep a Changelog format)
├── index.html                  # Main practice app entry point
├── keyshift/                   # Type Rivals kart game source (built & served at /rivals/)
│   ├── game.js                 # Race orchestration shell (logic in engine/competition/tour)
│   ├── format.js               # Pure display formatting (clock, key labels, asset paths)
│   └── storage.js              # Guarded localStorage records under the keyshift- prefix
├── src/
│   ├── main.js                 # App router, Foundations course, and track orchestration
│   ├── test-lab*.js            # Typing Tests engine, UI, passage flow, and heatmaps
│   ├── daily*.js               # Daily Test UTC challenge engine & streak logic
│   ├── foundations.js          # 11-lesson QWERTY/Colemak/Dvorak curriculum
│   ├── keyboard3d.js           # On-demand Canvas 2D keyboard & animated hand guide
│   ├── keyboard-palette.js     # Day/night palettes & per-key colors for the guide
│   ├── util.js                 # Shared pure helpers (HTML escaping, medians, clamp)
│   ├── performance/            # Adaptive learner, alignment diagnostics, corpus, backup
│   ├── progress-*.js           # History view, Monkeytype/TypeRacer import, JSON backups
│   ├── share-card.js           # Client-side Canvas PNG scorecard generator
│   └── routes.js               # Canonical route table & SEO metadata
├── public/                     # Static pages (/about, /changelog, /privacy, /feedback) & assets
├── scripts/
│   └── finalize-static.mjs     # Post-build static HTML pre-renderer & sitemap/headers generator
├── test/                       # Node test runner suite (unit, JSDOM UI, built-route checks)
└── docs/                       # Screenshots, gameplay GIF, ARCHITECTURE.md & social preview
```

---

## Documentation & History

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Module map, persistence model, build pipeline, and test layout.
- [`CHANGELOG.md`](CHANGELOG.md) — Release history, in Keep a Changelog format.

---

## Contributing & Security

- Contributions are welcome! See [`CONTRIBUTING.md`](CONTRIBUTING.md) for development guidelines and pull request checks.
- Please review [`SECURITY.md`](SECURITY.md) before reporting vulnerabilities.
- Community interactions follow [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

---

## License & Acknowledgments

- **Code License:** [MIT License](LICENSE) (Johann Dowa).
- **Runtime:** Zero third-party runtime JavaScript dependencies—built with vanilla ES modules and native Web APIs (Canvas 2D, Web Audio, Web Crypto, and `localStorage`).
- **Typography (SIL OFL 1.1):** [Barlow Condensed](https://github.com/jpt/barlow) (`public/keyshift/assets/Barlow-LICENSE.txt`), [IBM Plex Mono](https://github.com/IBM/plex) (`public/keyshift/assets/Plex-LICENSE.txt`), and [DM Sans](https://fonts.google.com/specimen/DM+Sans) / [Space Mono](https://fonts.google.com/specimen/Space+Mono) via Google Fonts.
- **Literary Texts (Public Domain):** [Project Gutenberg](https://www.gutenberg.org/) editions of _Alice's Adventures in Wonderland_ (Lewis Carroll), _The Adventures of Sherlock Holmes_ (Arthur Conan Doyle), and _Pride and Prejudice_ (Jane Austen) — see [`public/assets/text-sources.json`](public/assets/text-sources.json) and [`public/assets/gutenberg-license.txt`](public/assets/gutenberg-license.txt).
- **Development, Testing & Build Tooling (dev-only, MIT):** [Node.js](https://nodejs.org/) built-in test runner & standard modules (`node:test`, `node:fs`, `node:path`, `node:crypto`, `node:module`, `node:vm`), [Vite](https://vite.dev/), [jsdom](https://github.com/jsdom/jsdom), [ESLint](https://eslint.org/) (`eslint`, `@eslint/js`, `globals`), and [Prettier](https://prettier.io/).
- **Full Attribution Ledger:** See [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
