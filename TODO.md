# TODO — Call Bridge

Status key: `[ ]` not started, `[~]` in progress, `[!]` blocked on a decision. Version: `0.1.0` (setup).

Open work only. Move finished lines to `docs/archive/todo/done.md` (newest first) and note them in `DEVLOG.md`.

## Phase 1: Pure Rules Engine (`src/rules/`)

- Done (2026-12-29) — moved to `docs/archive/todo/done.md`.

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
