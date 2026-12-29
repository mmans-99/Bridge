# DEVLOG — Call Bridge

Latest session entries only. Older days move to the top of `docs/archive/devlog/<year-month>.md`.

## 2026-12-29

- Initialized `mmans-99/Bridge` mirroring the `mmans-99/pubby` structure (read-only reference; nothing modified in `pubby`).
- Copied required assets from `pubby`: `src/pwa/cards/`, `src/pwa/music/`, `src/audio/samples/`, `src/ui/fonts/`, `src/ui/cards-drawn.*`, `src/ui/styles.css`, and PWA icon/service-worker files.
- Created starter documentation: `CLAUDE.md`, `PROJECT.md` (with approved Call Bridge rules sections 1–5), `CODE.md`, `TODO.md`, `DEVLOG.md`, and `README.md`.
- Configured `package.json`, `tsconfig.json`, `tsconfig.rules.json`, `build.mjs`, `.github/workflows/pages.yml`, `.gitignore`, `.gitattributes`, and placeholder `src/index.html` + `src/main.ts` so `npm run check` and `npm run build` are ready.
- Added standing rule in `CLAUDE.md` to warn the user to start a fresh chat when a conversation gets too long.
- Recorded approved design decisions in `PROJECT.md` section 6 (optional/adjustable target score, tie -> Ultimate Round, immediate lock-in ratchet bidding, Solo vs. 3 bots first then Multiplayer, no pass-and-play).
- Completed Phase 1 pure rules engine (`src/rules/types.ts`, `cards.ts`, `deal.ts`, `bidding.ts`, `play.ts`, `scoring.ts`, `index.ts`) and 17 unit tests in `tests/rules/`. Verified `npm run check`, `npm test` (17/17 pass), and `npm run build`.
- Completed Phase 2 session layer (`src/session/types.ts`, `match.ts`, `storage.ts`, `index.ts`) and basic bot AI (`src/ai/bot.ts`, `index.ts`), plus `src/ai/**/*.ts` in `tsconfig.rules.json` and 12 new unit tests in `tests/session/` & `tests/ai/`. Verified `npm run check`, `npm test` (29/29 pass), and `npm run build`.
- Completed Phase 3 offline phone UI & audio (`src/audio/sound.ts`, `index.ts`; `src/ui/settings.ts`, `cards.ts`, `screens.ts`, `controller.ts`, `bridge.css`, `index.ts`; `src/main.ts`, `src/index.html`, `build.mjs`). Wired all 6 themes/card decks, 5 music packs, bundled SFX samples, Home/Bidding/Table/Summary/Finished screens, Scoreboard/Rules/Settings modals, offline SW registration, and localStorage save/resume. Verified `npm run check`, `npm test` (29/29 pass), `npm run build` (`dist/index.html` 692.4 KB), and live browser check (with minor fixes for trick-winner grammar, SVG favicon, and fallback card corner alignment).
