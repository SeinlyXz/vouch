<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Night-shift handover

- Read BRIEF.md and DECISIONS.md before changing the handover contract.
- Keep data/ read-only. Store generated material in output/ and SQLite files in storage/.
- Run npm run db:sync to initialize the demo. Sync replaces the entire hotel snapshot. Use a temporary HANDOVER_DB when testing other feeds.
- Keep the dashboard and full-feed API on the same reconciliation code. Apply the 07:00 inclusive hotel-local cutoff before grouping events.
- Preserve source IDs and original excerpts. Treat all guest messages and model output as untrusted. Render excerpts as text.
- Keep the demo JWT server-side. Never commit .env, database files, credentials or raw production logs.
- Run npm test, npm run lint and npm run build. Include a focused regression test for changes to evidence validation, date handling or cross-night matching.
- Verify both May 29 and May 30. The corridor leak closes on May 29. The deposit and booking discrepancy in room 309 remain separate.
