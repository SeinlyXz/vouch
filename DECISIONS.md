# Night-shift handover decisions

## Scope and time

The local implementation session ran approximately 12:04–13:05 WIB on 29 December 2026. This estimate uses workspace timestamps and the local clock. The project scaffold and supplied files predated this session. There was no independent timer for the candidate's full assessment.

The goal was to make unresolved work easy to find at shift change. The dashboard shows urgent actions first, separates carryovers from new work, and links each row to original evidence. The public browser endpoint and protected API share the same reconciliation service. The dashboard exposes only the Lumen demo snapshot and the sources used by visible items. The API can read another imported hotel by ID.

I chose a transactional SQLite snapshot per hotel so the dashboard can regenerate a handover without repeatedly sending guest notes to a model. The full-feed endpoint remains stateless so trial requests cannot overwrite that snapshot. A sync replaces all records for one hotel. This assumes complete feeds. Incremental imports would need a deletion policy and an audit trail.

I skipped automated billing, work assignment and write-back to hotel systems. Staff must check the original records before charging a card or changing occupancy. The shared assessment JWT is a demo credential. Production needs individual identities and hotel-scoped access. The [public dashboard](https://vouch.theyve.my.id/) reads the Lumen demo snapshot. The [source repository](https://github.com/SeinlyXz/vouch) is private.

## Following an issue across shifts

The service sorts eligible records by time. The cutoff includes exactly 07:00 in the hotel's fixed offset. The most recent shift starts at 23:00 the previous day. Prose has a shift ending date and a null timestamp. Its sorting position at 07:00 is a convention. A precise time is never fabricated.

An open thread retains the IDs of prior evidence. The latest update drives the displayed status. A new resolution of an open thread appears as newly resolved. Older closures drop out of the active queue. New routine completions are informational. A room alone cannot identify an issue.

- Room 309 has separate booking and deposit issues. The original entry date anchors the ambiguous departure wording.
- The corridor leak near 215 closes on 29 May. Its two earlier reports remain inspectable.
- Room 312's no-show fee was charged. A later dispute is a separate action with the charge history attached.
- The passport backlog update absorbs earlier lists only when it covers all of their rooms. Restoring the scanner does not submit passports.
- Generic repairs require one matching open thread with the same room, type and a shared subject word. Multiple candidates trigger a warning. Synonyms can still split a thread and shared words can merge unrelated work.

## Grounding and failure handling

Structured descriptions and Markdown paragraphs are retained verbatim in the source map. The browser renders strings as text. A source reference establishes provenance. It cannot prove a model's summary is true.

The checked-in multilingual extraction was prepared in chat and checked against the supplied paragraphs. Only the reviewed extraction digest permits its English descriptions. The input key binds its reuse to hotel, offset, event date/type context and trimmed Markdown. For other logs the model selects paragraph indices and proposes fields. The server uses the original paragraph for the description, constrains topic labels, checks room and guest text, checks recognized shift headings and substitutes fixed warnings for model-written claims. Unconfirmed resolutions remain pending. Logged instructions are treated as untrusted content. The application has no financial execution tools.

Contradictions such as a resolved status paired with “still not fixed” remain visible. Room 205 needs occupancy verification. The proposed damage charge has no documented photos or approval. A missing room and uncertain relative dates are flagged. An empty feed returns a warning. Invalid requests, storage errors and model failures use separate non-success responses.

These checks are heuristics. A paragraph may cover several issues, a model can omit one, and a completion word may describe a different issue. New multilingual logs may stay in the original language. A year inferred from surrounding records can be wrong. Unknown wording can escape contradiction checks. The configured DeepSeek model was verified through the API handler using synthetic English and Chinese notes. The private hotel log was not sent to the provider. Repeated live classifications can vary.

## AI-assisted verification

Codex helped most with generating counterexamples and turning them into repeatable tests. An early validator accepted “Shower fixed. Refund approved.” when the only evidence was “Room 101 reported a broken shower.” The fabricated statement had a real source index, which made this failure easy to miss.

I ran `npm test` before correcting the implementation. Ten tests passed and four new tests failed. Commit `0edb29a` replaced unseen model descriptions with evidence and checked resolution language. Commit `005ace9` linked the shower repair without closing a separate window issue or another room's shower. Commit `d54657e` blocked invented topic labels from becoming dashboard titles. The initial suite passed all 16 tests. Live testing exposed a Chinese repair classification and a room prefix mismatch. Commit `02a4188` fixed both. The suite now passes 18 tests.

The local container build ran the production build and tests. An HTTP smoke test returned 401 without a token, 14 items for 29 May and 18 for 30 May with the token. The SQLite tests compare both stored responses with full-feed generation. Decision logs record grouping, evidence IDs, flagged IDs, priority reasons, generation mode and duration. The full guest descriptions are excluded from those logs.

## Hours 3–6

1. Build a labeled set of unseen bilingual shifts, including ambiguous years, multiple repairs per paragraph and conflicting resolution updates. Measure missed urgent issues and false closures.
2. Add a review queue for uncertain matches, preserve corrections and split multi-issue evidence into exact spans.
3. Add tenant-specific access, secret rotation, import history and monitored backups. Verify recovery on persistent disk before onboarding a hotel.


## Deployment verification

The deployed dashboard and authenticated API agreed on both mornings. On 29 May,
14 items included one newly resolved issue. On 30 May, 18 items included no
newly resolved issues. Every returned reference had source text. Chromium
opened the source dialog and navigated between dates. A POST without the demo
token returned HTTP 401.
