# Doozie! – notes for Claude Code agents

- Plain JS + three.js r159, built into one file: `node build.mjs` → `docs/index.html`. Keep it that way.
- Branches: lanes work on their own branch based on `dev` and hand it to the PM thread, which merges it, adds the build line to `CHANGELOG.md` and pushes the same commit to both `main` (live) and `dev`. Since 2026-12-19 Quentin wants no dev/live split, so the two always match; lanes don't push to `main` or `dev` themselves.
- Don't edit `CHANGELOG.md` or commit `docs/index.html` from a lane branch (the PM rebuilds it), and stay inside your lane's files (see the project brief). New src files take a number that keeps load order right.
- Tunable numbers live in `TUNING` (src/01b-tuning.js), never hard-coded.
- Before handing over: `npm test` (build, driving test track, guest test, smoke test, network join test).
- Reports to Quentin are plain English: what changed, what to try on the pad, what to look for.
- **Live agent on the K16:** you watch the play session. Read `feedback/LIVE-AGENT.md` first and follow it. Run `npm run dev` (game + live reload + feedback inbox on one port).
