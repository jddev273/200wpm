# Contributing to 200 WPM

Thanks for your interest in contributing to **200 WPM**!

## Development Setup

Requirements: **Node.js >= 20.19.0** (see `.nvmrc`) and npm.

```bash
git clone https://github.com/jddev273/200wpm.git
cd 200wpm
npm install
npm run dev
```

Open the local URL printed by Vite. No backend, database, or environment variables are required for local development.

## Quality Checks

Run the full verification suite before opening a pull request:

```bash
npm run verify
```

This runs:

1. `npm run lint` — ESLint checks across `src/`, `keyshift/`, `scripts/`, `test/`, and `public/assets/*.js`
2. `npm run format:check` — Prettier formatting verification
3. `npm run build` — Vite production bundle + `scripts/finalize-static.mjs` static route generation
4. `npm test` — Node test runner across all `test/*.test.mjs` suites (including built-route validation in `test/routes.test.mjs`)

To auto-format code with Prettier:

```bash
npm run format
```

## Design & Architecture Principles

- **Zero-account, client-side first:** All typing records, adaptive learner state, and race ghosts stay in browser storage with SHA-256-verified JSON backup/restore.
- **Measurement integrity:** Practice and assessment text pools are kept strictly disjoint (`src/performance/content.js`, `src/performance/corpus.js`). Preserving this separation is essential when adding new text or drills.
- **Clean localStorage backwards compatibility:** Existing keys such as `fortyfive-*` and `200wpm-*` are depended on by live users; never rename storage keys without a migration path.
- **Keep dependencies minimal:** Only add runtime dependencies when strictly justified.

## Pull Request Process

1. Fork the repository and create a branch from `main`.
2. Make focused changes and add or update unit tests under `test/`.
3. Run `npm run verify` and ensure all checks pass.
4. Open a pull request using the repository PR template.
