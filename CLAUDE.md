# CLAUDE.md — Call Bridge Working Rules

Read this file at the start of every session.

## Standing Rules

1. **Source of truth:** `PROJECT.md` holds the approved game rules and design specs. Never invent or change a game rule without user approval.
2. **Pubby is read-only:** `mmans-99/pubby` is only a reference/asset source. Never modify, commit to, or push to `mmans-99/pubby`.
3. **Ask before pushing:** Show a summary of changes and test/check results before committing and pushing, unless the user explicitly approved the push for that task.
4. **Long chats:** When a chat starts getting long (many turns, large diffs, or completing a major phase), proactively tell the user to start a fresh chat — and summarize the current state in `TODO.md` and `DEVLOG.md` first so the next chat picks up cleanly with zero lost context.
5. **No wasted work:**
   - Run targeted tests for the files you changed after small steps.
   - Before a test build or push, run `npm run check`, `npm test`, and `npm run build`.
   - If the same check fails twice, stop and report the exact failure instead of looping.
6. **Delegation / orchestration:**
   - Plan and document approved changes in `PROJECT.md` / `CODE.md` clearly before writing code.
   - For multi-step builds or isolated fixes, split work cleanly (one task or slice at a time; never two helpers editing the same files at once).
   - Keep `PROJECT.md` and `CODE.md` explicit enough that any helper or future chat can build without guessing design choices.

## What Each File Is For

| File | Purpose | Update when |
|---|---|---|
| `CLAUDE.md` | These working rules | Rules change (only with user approval) |
| `PROJECT.md` | The game spec: rules, mechanics, scoring, open questions | Any rule or design decision changes |
| `CODE.md` | Technical plan: architecture, stack, conventions, testing | Any technical decision changes |
| `TODO.md` | Open task list by phase, with status | Any task starts, finishes, or is added |
| `DEVLOG.md` | Dated log of what happened in each session | Every session, before each commit |
| `docs/archive/` | Finished plans, specs, to-dos, and old log entries, word for word | When something is finished |

## Archive Policy (keep MD files short, delete nothing)

- **Reading:** Don't read `docs/archive/` by default. `PROJECT.md` and `CODE.md` keep an index when plans move there.
- **Moving:** After a push that finishes a plan, move its section word for word into `docs/archive/code/` (or `docs/archive/project/` for specs) and leave a one-line index entry. If a spec changed a game rule, keep the rule in `PROJECT.md`.
- **TODO:** Open items only. Move finished lines to `docs/archive/todo/done.md` (newest first).
- **DEVLOG:** Keep the latest day with entries. Move older entries to the top of `docs/archive/devlog/<year-month>.md`.
- **Size limits:** Run `wc -c *.md` before every push. Limits (1 KB = 1,000 bytes):
  - `CLAUDE.md`: 12 KB
  - `TODO.md`: 10 KB
  - `DEVLOG.md`: 30 KB
  - `CODE.md`: 120 KB
  - `PROJECT.md`: 120 KB
- Never delete text to save space: move it to `docs/archive/`. Never reuse a section number.

## Checks

- Small step: run only the tests covering what changed (and `npm run check` if types changed).
- Before a test build / push:
  - `npm run check`
  - `npm test`
  - `npm run build`
- If changes touch `src/rules/`, `src/session/`, `src/ai/`, or `src/net/`, make sure all unit tests pass before pushing.

## Session Checklist

- [ ] Read `CLAUDE.md`, `TODO.md`, and the latest `DEVLOG.md` entry. Then only the parts of `PROJECT.md` and `CODE.md` needed for the task.
- [ ] Confirm which tasks are approved before starting them.
- [ ] Check whether the chat is getting long — if so, warn the user to open a new chat once the current step is wrapped up.
- [ ] Before committing/pushing: run `npm run check`, `npm test`, and `npm run build`.
- [ ] Update all five MD files as needed and run `wc -c *.md` to check size limits.
- [ ] Add a `DEVLOG.md` entry for the session.
- [ ] After a push that finishes a plan: archive it under `docs/archive/`.
