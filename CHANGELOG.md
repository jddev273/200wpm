# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-04

First open-source release of 200 WPM, live at [200wpm.com](https://200wpm.com).

### Added

- **Typing Tests** — Timed (15s, 30s, 60s, 120s, custom), Words, Quotes (1,892 public-domain excerpts with a searchable quote browser), Code (JavaScript, TypeScript, Python, Rust, Go, C++, SQL, HTML), Numbers, Custom, and Zen modes across 6 languages, with Stop, Expert, and Master error rules.
- **Daily Test** — Deterministic UTC-pinned 60-second daily passage with local streak tracking and shareable challenge URLs.
- **Foundations** — 11-lesson touch-typing curriculum for QWERTY, Colemak, and Dvorak, with optional in-browser QWERTY key emulation, per-layout progress, and a toggleable translucent Canvas hand guide.
- **Performance** — Adaptive typing coach with disjoint practice and assessment corpora (1,536 practice + 1,536 assessment sentences), bigram/trigram/capitalization weakness ranking, targeted interventions (precision, chunking, rhythm), and delayed retention reviews at 1, 3, 7, 14, and 30 days.
- **Type Rivals** (source in `keyshift/`) — Kart typing game with 49 progressive AI rivals (12 to 200 WPM), 4 circuit themes, sector split telemetry, Pit Drills, Daily Heat, and shareable URL-hash ghost duels.
- **Progress & Backups** — Local browser persistence with SHA-256 checksummed JSON export/import and history importers for Monkeytype (CSV/JSON) and TypeRacer (CSV/JSON).
- **Results & sharing** — Per-second WPM chart, keystroke timing heatmap, and client-side Canvas PNG scorecards (Copy card, Save PNG, Web Share / X).
- **Static site pipeline** — Post-build pre-rendering of 44 crawlable static SEO routes with per-route JSON-LD, 3 legacy redirects, generated `sitemap.xml`, `_headers`, and `_redirects` for zero-backend static hosting.
- **Test suite** — 127 unit, JSDOM UI, and built-route tests running on Node's built-in test runner, plus ESLint and Prettier checks wired into `npm run verify` and CI.

[1.0.0]: https://github.com/jddev273/200wpm/releases/tag/v1.0.0
