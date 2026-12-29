# Call Bridge

A 4-player Call Bridge card game built as an offline-first web app for phones, mirroring the architecture and asset pipeline of `mmans-99/pubby`.

## Documentation

- [`CLAUDE.md`](CLAUDE.md) — Working rules, check rules, and archive policy
- [`PROJECT.md`](PROJECT.md) — Game specification (deal, calling, trick-taking, scoring, Ultimate Round)
- [`CODE.md`](CODE.md) — Technical plan, folder layout, copied assets, and build pipeline
- [`TODO.md`](TODO.md) — Open task list by phase
- [`DEVLOG.md`](DEVLOG.md) — Dated session log

## Commands

```bash
npm install
npm run check   # Type-check rules, session, tests, and UI
npm test        # Run unit tests with tsx + node:test
npm run build   # Bundle into dist/ with esbuild
```
