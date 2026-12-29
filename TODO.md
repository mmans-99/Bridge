# TODO — Call Bridge

Status key: `[ ]` not started, `[~]` in progress, `[!]` blocked on a decision. Version: `0.1.0` (setup).

Open work only. Move finished lines to `docs/archive/todo/done.md` (newest first) and note them in `DEVLOG.md`.

## Phase 1: Pure Rules Engine (`src/rules/`)

- [ ] Resolve open questions in `PROJECT.md` section 6 (target score, tie-breaks, lock-in button flow, v1 mode order).
- [ ] Build `src/rules/types.ts` and `src/rules/cards.ts` (52-card deck, rank ordering).
- [ ] Build `src/rules/deal.ts` (injected `Rng`, valid hand check: >= 1 spade & >= 1 A/K/Q/J, redeal loop).
- [ ] Build `src/rules/bidding.ts` (Round 2+: min 2, ratchet rule, free-for-all raises, table sum >= 11, lock-in gate).
- [ ] Build `src/rules/play.ts` (follow suit, forced trump, off-suit discard, trick winner).
- [ ] Build `src/rules/scoring.ts` (Round 1 `+1/trick`, Round 2+ calls 2–6 vs 7+, Ultimate Round exact-call win/replay).
- [ ] Write unit tests in `tests/rules/` covering every rule and edge case.

## Phase 2: Session Layer & Bots (`src/session/`, `src/ai/`)

- [ ] Match state, dealer rotation, round history, save/restore.
- [ ] Basic computer players for solo play and testing (valid bidding + legal trick play).

## Phase 3: Offline Phone UI (`src/ui/`, `src/audio/`)

- [ ] Wire copied card themes, fonts, SFX samples, and theme music from `src/pwa/` & `src/audio/`.
- [ ] Build bidding screen (free-for-all raises, ratchet lock, combined table sum meter showing `>= 11`).
- [ ] Build trick-taking table screen (4 seats, trump indicator, legal card highlight, forced trump feedback).
- [ ] Build round summary, scoreboard, target-score adjustment, and Ultimate Round screens.

## Phase 4: Multiplayer & Polish (`src/net/`)

- [ ] Decide multiplayer transport (pass-and-play first, then Nearby QR / Online relay like `pubby`).
- [ ] Replace placeholder PWA icons and title branding with Call Bridge-specific artwork if desired.
- [ ] Update `src/ui/fonts/` licence attribution if needed before any public release.
