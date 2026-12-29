# DEVLOG — Call Bridge

Latest session entries only. Older days move to the top of `docs/archive/devlog/<year-month>.md`.

## 2026-12-29

- Initialized `mmans-99/Bridge` mirroring the `mmans-99/pubby` structure (read-only reference; nothing modified in `pubby`).
- Copied required assets from `pubby`: `src/pwa/cards/`, `src/pwa/music/`, `src/audio/samples/`, `src/ui/fonts/`, `src/ui/cards-drawn.*`, `src/ui/styles.css`, and PWA icon/service-worker files.
- Created starter documentation: `CLAUDE.md`, `PROJECT.md` (with approved Call Bridge rules sections 1–5), `CODE.md`, `TODO.md`, `DEVLOG.md`, and `README.md`.
- Configured `package.json`, `tsconfig.json`, `tsconfig.rules.json`, `build.mjs`, `.github/workflows/pages.yml`, `.gitignore`, `.gitattributes`, and placeholder `src/index.html` + `src/main.ts` so `npm run check` and `npm run build` are ready.
- Added standing rule in `CLAUDE.md` to warn the user to start a fresh chat when a conversation gets too long.
