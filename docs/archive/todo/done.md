# Done — Call Bridge

Newest first.

## 2026-12-29 — Phase 1: Pure Rules Engine

- Resolved open questions in `PROJECT.md` section 6 (optional/adjustable target score, tie -> Ultimate Round, immediate lock-in ratchet flow, max call 13, Solo first then Multiplayer, no pass-and-play).
- Built `src/rules/types.ts` and `src/rules/cards.ts` (52-card deck, rank ordering).
- Built `src/rules/deal.ts` (injected `Rng`, valid hand check: >= 1 spade & >= 1 A/K/Q/J, redeal loop).
- Built `src/rules/bidding.ts` (Round 2+: min 2, ratchet rule, free-for-all raises, table sum >= 11, lock-in gate).
- Built `src/rules/play.ts` (follow suit, forced trump, off-suit discard, trick winner).
- Built `src/rules/scoring.ts` (Round 1 `+1/trick`, Round 2+ calls 2–6 vs 7+, Ultimate Round exact-call win/replay, match outcome with tie -> Ultimate Round).
- Wrote 17 unit tests in `tests/rules/` (`deal.test.ts`, `bidding.test.ts`, `play.test.ts`, `scoring.test.ts`) — all passing.
