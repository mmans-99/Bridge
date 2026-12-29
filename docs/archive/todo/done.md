# Done — Call Bridge

Newest first.

## 2026-12-29 — Phase 3: Offline Phone UI

- Wired copied card themes (`classic`, `pub`, `modern`, `deco`, `neon`, `warehouse`), bundled fonts, SFX samples (`src/audio/sound.ts`), and 5 theme music packs (`fireside`, `80s`, `rock`, `synth`, `techno`) from `src/pwa/` & `src/audio/`.
- Built bidding screen (`src/ui/controller.ts`, `bridge.css`) with free-for-all raises, ratchet lock-in, combined table sum meter (`>= 11`), bot calling/raising, and hand preview.
- Built trick-taking table screen with 4 seats, trump indicator, legal card highlight, forced trump / follow-suit / discard guidance pills, trick winner highlight, and automatic bot pacing.
- Built round summary, scoreboard modal, between-rounds target-score adjustment, Ultimate Round banner/replay states, match finished standings, Rules/Settings sheets, save/resume, and SW registration (`src/main.ts`, `src/index.html`, `build.mjs`).
- Verified `npm run check`, `npm test` (29/29 pass), `npm run build`, and browser smoke test.

## 2026-12-29 — Phase 2: Session Layer & Bots

- Built `src/session/types.ts`, `src/session/match.ts`, `src/session/storage.ts`, and `src/session/index.ts` (immutable match state machine, Round 1 immediate play, Round 2+ bidding/lock-in/ratchet, dealer rotation, round history, adjustable target score, Ultimate Round transitions, and pure JSON save/restore with schema validation).
- Built `src/ai/bot.ts` and `src/ai/index.ts` (`estimateHandStrength`, `chooseBotCall` with ratchet & table-min raise, `pickBotToRaise`, and `chooseBotCard` with legal play and double-call over-trick avoidance).
- Added `src/ai/**/*.ts` to `tsconfig.rules.json`.
- Wrote 12 unit tests in `tests/session/match.test.ts` and `tests/ai/bot.test.ts` — 29/29 total tests passing.

## 2026-12-29 — Phase 1: Pure Rules Engine

- Resolved open questions in `PROJECT.md` section 6 (optional/adjustable target score, tie -> Ultimate Round, immediate lock-in ratchet flow, max call 13, Solo first then Multiplayer, no pass-and-play).
- Built `src/rules/types.ts` and `src/rules/cards.ts` (52-card deck, rank ordering).
- Built `src/rules/deal.ts` (injected `Rng`, valid hand check: >= 1 spade & >= 1 A/K/Q/J, redeal loop).
- Built `src/rules/bidding.ts` (Round 2+: min 2, ratchet rule, free-for-all raises, table sum >= 11, lock-in gate).
- Built `src/rules/play.ts` (follow suit, forced trump, off-suit discard, trick winner).
- Built `src/rules/scoring.ts` (Round 1 `+1/trick`, Round 2+ calls 2–6 vs 7+, Ultimate Round exact-call win/replay, match outcome with tie -> Ultimate Round).
- Wrote 17 unit tests in `tests/rules/` (`deal.test.ts`, `bidding.test.ts`, `play.test.ts`, `scoring.test.ts`) — all passing.
