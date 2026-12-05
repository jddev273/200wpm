<div align="center">

# 200 WPM

**Fast, zero-signup typing speed tests, frosted-glass touch typing, adaptive drills, and a pseudo-3D kart racer—built with zero runtime dependencies.**

[**Try Live at 200wpm.com**](https://200wpm.com) · [**Play Type Rivals**](https://200wpm.com/rivals/) · [**Watch Demo on YouTube**](https://www.youtube.com/watch?v=nb2GzS_U4_o) · [**Architecture**](docs/ARCHITECTURE.md)

[![CI](https://github.com/jddev273/200wpm/actions/workflows/ci.yml/badge.svg)](https://github.com/jddev273/200wpm/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-233d2d.svg)](LICENSE)
[![Node.js >= 20.19](https://img.shields.io/badge/node-%3E%3D20.19.0-3e6230.svg)](.nvmrc)
[![Vite](https://img.shields.io/badge/bundled%20with-Vite%207-646cff.svg)](vite.config.js)
[![Zero Runtime Deps](https://img.shields.io/badge/runtime%20deps-0-233d2d.svg)](package.json)

</div>

---

## Feature Tour

| Typing Tests & Keystroke Heatmap (`/`)                                                                | Foundations — Frosted-Glass Hands (`/foundations/`)                                          |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![200 WPM live results, per-second WPM chart, and keystroke timing heatmap](docs/results-heatmap.png) | ![Foundations touch typing with translucent frosted-glass hands](docs/foundations-hands.png) |

| Code Mode in Night Theme (`/typing-test/code/typescript/`)             | Type Rivals — Mid-Race Boost (`/rivals/`)                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![TypeScript code typing test in Night mode](docs/code-night-mode.png) | ![Type Rivals racing down Sunbreak Coast with Boost active](docs/type-rivals-race.png) |

<details>
<summary>More views: Typing Test front door &amp; Adaptive Performance Coach</summary>

| Typing Test Front Door (`/`)                           | Adaptive Performance Coach (`/performance/`)                                     |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| ![200 WPM typing test interface](docs/typing-test.png) | ![Adaptive performance plan and live typing console](docs/performance-coach.png) |

</details>

### Watch the Gameplay Demo (YouTube)

[![Watch 200 WPM & Type Rivals Gameplay Demo on YouTube](docs/gameplay-thumbnail.png)](https://www.youtube.com/watch?v=nb2GzS_U4_o)

_Click to watch the 1080p demo on YouTube — live test + heatmap (`0:00`), Foundations glass hands (`0:09`), TypeScript Night mode (`0:15`), and Type Rivals boost racing (`0:20`)._

---

## Why 200 WPM?

- **Zero accounts, zero server lag:** Instant start with local browser persistence, SHA-256 checksummed JSON backup/restore, and **Monkeytype** / **TypeRacer** history imports.
- **Honest speed measurement:** Practice drills and assessment passages come from strictly disjoint corpora (`1,536 + 1,536` compositional sentences + `1,892` Project Gutenberg excerpts), so memorizing drills never inflates your benchmark WPM.
- **No heavy runtime frameworks:** Pure vanilla ES modules + native Web APIs (`Canvas 2D`, `Web Audio`, `SubtleCrypto`, `ResizeObserver`) — `~63 KB` gzipped main bundle, `~39 KB` gzipped game bundle.

---

## Core Modules & Modes

- **Typing Tests (`/`)** — Timed (`15s`, `30s`, `60s`, `120s`, custom), Words, Quotes (searchable 1,892-passage library), Code (`JavaScript`, `TypeScript`, `Python`, `Rust`, `Go`, `C++`, `SQL`, `HTML`), Numbers, Custom, and Zen modes across 6 languages, with `Stop`, `Expert`, and `Master` error rules.
- **Daily Test (`/daily/`)** — Deterministic UTC-pinned 60-second daily passage with local streak tracking and shareable challenge URLs.
- **Foundations (`/foundations/`)** — 11-lesson touch-typing curriculum for **QWERTY**, **Colemak**, and **Dvorak** (with optional in-browser QWERTY key emulation) and a toggleable translucent **HTML5 Canvas hand guide**.
- **Performance (`/performance/`)** — Adaptive typing coach with bigram/trigram/capitalization weakness ranking, targeted interventions (`precision`, `chunking`, `rhythm`), and delayed retention reviews (`1`, `3`, `7`, `14`, and `30` days).
- **Type Rivals (`/rivals/`, source in `keyshift/`)** — Arcade kart typing game with 49 progressive AI rivals (`12`–`200 WPM`), 4 circuits, sector split coaching, Pit Drills, Daily Heat, and shareable URL-hash ghost duels.
- **Progress & Portability (`/progress/`)** — Unified speed history, personal records, backup export/restore, and external CSV/JSON imports.

---

## Engineering Highlights

> Deep dive into module boundaries, state schemas, and route generation: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

- **Exact Deadline & Keystroke Telemetry (`src/test-lab-engine.js`, `src/performance/engine.js`)** — Uses monotonic `performance.now()` timestamps, clamps timed tests at the exact deadline even when `setInterval` ticks arrive late, separates error-recovery pauses from clean transition medians (`lowerMedian`), and isolates assessment pools from practice drills.
- **Stationary DOM Passage Rendering (`src/test-passage-flow.js`)** — Reuses pre-rendered character `<span>` nodes and scrolls smoothly via `ResizeObserver` + `MutationObserver` line tracking without rebuilding DOM trees mid-typing.
- **Offscreen-Composited Canvas Glass Hands (`src/keyboard3d.js`, `src/keyboard-palette.js`)** — Draws unified translucent hands on an offscreen layer and carves interior knuckle strokes with `destination-out` compositing for crisp, seam-free overlays over live keycaps, paired with synthesized Web Audio key clicks and opposite-hand `Shift` cues.
- **Pole Position / OutRun Pseudo-3D Road Renderer (`keyshift/scene.js`, `keyshift/kart-art.js`)** — Projects sine-wave track curves via `1 / z` perspective division, two-tier depth slicing, painter's-algorithm sorted 3D barriers/foliage/karts, and 2× cached two-piece kart sprites that lean into corners.
- **Client-Side Canvas PNG Scorecards (`src/share-card.js`)** — Generates shareable PNG scorecards (`Copy card`, `Save PNG`, Web Share / X) directly on an HTML5 `<canvas>` with zero server round-trips.
- **Static Multi-Route SEO Pre-Rendering (`scripts/finalize-static.mjs`)** — Post-build pipeline emitting 44 static HTML routes, 3 legacy redirects, per-route JSON-LD schemas, content-hashed asset busting, `sitemap.xml`, `_headers`, and `_redirects`.

---

## Quick Start

Requires **Node.js `>= 20.19.0`** (see [`.nvmrc`](.nvmrc)).

```bash
git clone https://github.com/jddev273/200wpm.git
cd 200wpm
npm install
npm run dev
```

Open the local URL printed by Vite—no database, API keys, or environment variables required.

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
└── docs/                       # Screenshots, YouTube thumbnail, ARCHITECTURE.md & social preview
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
