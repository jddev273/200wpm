# Third-Party Licenses & Asset Attributions

**200 WPM ships with zero third-party runtime JavaScript dependencies**—the browser application runs on vanilla ES modules and native Web APIs (Canvas 2D, Web Audio, Web Crypto, and `localStorage`).

This document records the open-source fonts, public-domain literary texts, media assets, and development/build tooling used in the project.

## Non-Code Assets & Content

| Asset / Content                                                | Source / Author                              | License / Terms                                              | Location                                                                    |
| -------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| _Alice's Adventures in Wonderland_                             | Lewis Carroll (Project Gutenberg #11)        | Public Domain (Project Gutenberg License)                    | `public/assets/literary-corpus.json`, `public/assets/gutenberg-license.txt` |
| _The Adventures of Sherlock Holmes_                            | Arthur Conan Doyle (Project Gutenberg #1661) | Public Domain (Project Gutenberg License)                    | `public/assets/literary-corpus.json`, `public/assets/gutenberg-license.txt` |
| _Pride and Prejudice_                                          | Jane Austen (Project Gutenberg #1342)        | Public Domain (Project Gutenberg License)                    | `public/assets/literary-corpus.json`, `public/assets/gutenberg-license.txt` |
| Barlow Condensed font (`barlow-800.woff2`)                     | The Barlow Project Authors                   | SIL Open Font License 1.1                                    | `public/keyshift/assets/Barlow-LICENSE.txt`                                 |
| IBM Plex Mono font (`plex-400.woff2`)                          | IBM Corp.                                    | SIL Open Font License 1.1                                    | `public/keyshift/assets/Plex-LICENSE.txt`                                   |
| DM Sans & Space Mono (runtime stylesheet)                      | Google Fonts                                 | SIL Open Font License 1.1                                    | Loaded in `index.html`                                                      |
| Race audio (`overtake.mp3`), track backdrops & rival portraits | Original / commissioned assets for 200 WPM   | See repository `LICENSE` (attribution appreciated if reused) | `public/assets/`, `public/keyshift/assets/`                                 |

---

## Development & Build Tooling (`devDependencies`)

These packages are used only during local development, linting, testing, and static bundling—not shipped in production browser bundles:

- **Vite** (`vite` ^7.1.7) — MIT License (dev server, bundler, and `loadEnv` in `scripts/finalize-static.mjs`)
- **jsdom** (`jsdom` ^26.1.0) — MIT License (headless DOM test harness in `test/ui.test.mjs`)
- **ESLint** (`eslint` ^10.16.0, `@eslint/js` ^10.0.1) — MIT License (static linting)
- **globals** (`globals` ^17.15.0) — MIT License (browser/Node global definitions for ESLint)
- **Prettier** (`prettier` ^3.10.2) — MIT License (code formatting)
- **Node.js built-in modules** (`node:test`, `node:assert/strict`, `node:fs`, `node:path`, `node:crypto`, `node:module`, `node:vm`) — MIT License (Node.js runtime)
