# CODE.md — Call Bridge Technical Plan

Status: Initial setup (2026-12-29), mirroring `mmans-99/pubby`.

## 1. Guiding Principles

- **Pure rules engine:** `src/rules/` has zero DOM, network, storage, or `Math.random` calls. All randomness is injected via an `Rng` function so tests are deterministic.
- **Single self-contained app:** Plain TypeScript, no UI framework, bundled with `esbuild` into `dist/` for offline-first mobile play on GitHub Pages.
- **Asset reuse without coupling:** Card artwork, fonts, audio samples, and theme music were copied from `mmans-99/pubby` into this repo on 2026-12-29. `pubby` itself is never modified.

## 2. Folder Layout

| Path | Responsibility |
|---|---|
| `src/rules/` | Pure Call Bridge rules: deck, deal validation, bidding/ratchet/lock-in, trick-taking, scoring, Ultimate Round |
| `src/session/` | Match state, round progression, seating, dealer rotation, undo/history/save helpers |
| `src/ai/` | Computer player bidding & trick-play logic (added after rules engine is done) |
| `src/audio/` | Sound engine, SFX (`samples/`), and theme music loader (`src/pwa/music/`) |
| `src/net/` | Future multiplayer transport (Nearby WebRTC/QR and/or Online relay) |
| `src/ui/` | Plain TypeScript DOM screens, card rendering, fonts (`fonts/`), themes (`styles.css`, `cards-drawn.*`) |
| `src/pwa/` | Icons, `manifest.webmanifest`, `sw.js`, card images (`cards/`), music (`music/`) |
| `src/content/` | Bundled Markdown copy (quick rules, labels, etc.) |
| `tests/` | Node built-in test runner (`node:test` + `node:assert`) run with `tsx` |
| `docs/archive/` | Archived plans, specs, done TODO lines, and older DEVLOG entries |

## 3. Stack & Build

- **Language:** TypeScript (strict mode, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`).
- **Bundler:** `esbuild` via `build.mjs` (`npm run build` outputs `dist/`).
- **Tests:** `tsx --test "tests/**/*.test.ts"` (`npm test`).
- **Type checks:** `tsc --noEmit -p tsconfig.rules.json && tsc --noEmit -p tsconfig.json` (`npm run check`).
- **Hosting:** GitHub Pages via `.github/workflows/pages.yml` (deploys `dist/` on push to `main`; ignores `**.md` changes).

## 4. Copied Assets (from `mmans-99/pubby`, read-only source)

| Asset | Destination | Size (approx) |
|---|---|---|
| Picture card themes (`.webp`) | `src/pwa/cards/` | 3.8 MB |
| Theme music (`.mp3`) | `src/pwa/music/` | 16 MB |
| Sound effect samples (`.mp3`) | `src/audio/samples/` | 204 KB |
| Bundled OFL fonts (`.woff2`) | `src/ui/fonts/` | 404 KB |
| Drawn card fallback + styles | `docs/reference/cards-drawn.*`, `src/ui/styles.css` | ~150 KB |
| PWA icons & service worker | `src/pwa/icon*.png`, `icon.svg`, `apple-touch-icon.png`, `sw.js` | ~75 KB |

Note: `src/pwa/manifest.webmanifest` was updated for Call Bridge metadata (`name`, `short_name`, `description`).

## 5. Planned Rules Engine API (`src/rules/`)

Keep it minimal and testable before writing any UI:

- `types.ts` — `Suit`, `Rank`, `Card`, `PlayerIndex` (`0 | 1 | 2 | 3`), `Phase`, `CallState`, `Trick`, `RoundState`, `MatchState`, `Rng`
- `cards.ts` — 52-card deck creation, rank ordering (`2..A`), card formatting helpers
- `deal.ts` — Fisher-Yates shuffle with injected `Rng`, deal 13 each, `isValidHand()` (>= 1 spade AND >= 1 `A/K/Q/J`), automatic redeal loop
- `bidding.ts` — Round 2+ calls: min `2`, ratchet (no lowering), free-for-all raises, table sum `>= 11`, lock-in gate
- `play.ts` — legal moves (follow suit -> forced spade trump -> off-suit discard), trick winner evaluation
- `scoring.ts` — Round 1 (`+1` per trick), Round 2+ (`2–6` safe/miss/double-penalty, `7+` double/miss), Ultimate Round exact-call win/replay check
- `index.ts` — re-exports public rules API

## 6. Conventions

- Rules engine never imports from `src/ui/`, `src/audio/`, or `src/net/`.
- Every rule edge case (invalid deal redeal, forced trump, double-call penalty at `2 × call`, `7+` no over-call penalty, Ultimate Round `0` / `2+` exact winners replay) gets explicit unit tests.
- Keep `build.mjs` self-contained: fonts inlined as base64, `.md` as text, `.mp3` as binary, `cards/` and `music/` copied into `dist/` for service-worker caching.

## Archive Index

_(None yet.)_
