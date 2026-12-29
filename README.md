# Full Stack Engineer Technical Assessment

Build a reliable night-shift handover service from structured events and free-text hotel logs.
Include a simple browser view to select a morning and inspect the evidence behind each item.

Start with [BRIEF.md](BRIEF.md). Allow about two hours of focused work.

The sample inputs are:

- [data/events.json](data/events.json) — structured front-desk events.
- [data/night-logs.md](data/night-logs.md) — the relief staff's free-text night log.

Send the deliverables listed in the brief to **hr@vouch-technologies.com**.
If you received an invitation, follow any additional instructions in that email.

## Review the deployment

- [Public dashboard](https://vouch.theyve.my.id/) opens without a login.
- [Handover API](https://vouch.theyve.my.id/handover) accepts authenticated POST requests.
- [GitHub repository](https://github.com/SeinlyXz/vouch) requires collaborator access.

Run this example from the repository root after installing dependencies. It reads
the demo token locally and requests the stored snapshot. No model key is needed.

```sh
TOKEN=$(npm run --silent auth:token)
curl -fsS https://vouch.theyve.my.id/handover \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"hotelId":"lumen-sg","morningDate":"2026-05-29"}'
```

The deployed sample returned 14 items on 29 May and 18 on 30 May 2026.
Select a row to inspect its original sources.

## Run with Node.js

Use Node.js 22.13+ with built-in SQLite. From the project root, run the following commands.

```sh
npm install
npm run db:sync
npm run dev
```

Open http://localhost:3000 directly. The dashboard is public. Its read-only
`GET /api/dashboard` endpoint accepts only an optional `morningDate` and
returns the Lumen demo hotel's items, warnings and referenced source text.
It cannot select other hotels, import events or invoke the LLM. Keep private
records out of the public demo snapshot. The separate `POST /handover`
endpoint requires a bearer token.

**Demo access only.** The shared JWT in `services/auth/demo.ts` expires on
1 January 2030 UTC. Anyone with the source can use it for every hotel.
Replace this fixture with managed authentication before using real guest records.

## SQLite

The default database is `storage/handover.sqlite`. Set `HANDOVER_DB` in `.env`
to select another path. The server and import command need the same persistent
disk. The SQLite file contains guest records and must stay outside public assets.

- `npm run db:migrate` applies pending numbered SQL files from `services/db/migrations` in filename order.
- `npm run db:sync` migrates and imports `data/events.json` with `data/night-logs.md`, reusing the matching normalized JSON in `output/`.
- `npm run db:sync -- path/to/events.json` imports a structured feed alone.
- `npm run db:sync -- path/to/events.json path/to/log.md` includes a custom Markdown log. Changed prose or context can trigger an LLM request.

Each sync replaces the complete snapshot for that hotel in one transaction.
Missing records, including previous prose on a JSON-only sync, are removed.
Other hotels remain unchanged. Failed imports preserve the previous snapshot.
Run sync again after editing inputs or regenerating the normalized JSON.
Reports are computed from the stored records when requested.

## Tests and optional normalization

Run `npm test` for the API, migration, sync and normalization tests.
To regenerate the saved extraction, set `OPENAI_API_KEY` in `.env` and run
`npm run normalize` or `bun run normalize`.

The command sends the full Markdown log, hotel offset, event
dates and event types to OpenAI using `gpt-4o-mini`. Use `OPENAI_BASE_URL`
(including the API version) and `OPENAI_MODEL` for a compatible provider.

The command replaces `output/night-logs.json` after successful validation.
Both files in `data/` are read-only inputs. The checked-in sample was extracted
in chat and passed through the normalizer. Each prose event uses the local
shift ending date and a null timestamp. Source text comes directly from the
referenced Markdown paragraph. Only the reviewed sample uses translated summaries. Newly extracted records
display the original paragraph. Classification, date inference and coverage
can still be wrong. Inspect the evidence and warnings before acting.

## POST /handover

Send the JWT as a bearer token. Missing or invalid tokens return 401.
Omit `morningDate` to select the latest morning for a stored hotel.

```sh
TOKEN=$(npm run --silent auth:token)
curl -sS http://localhost:3000/handover -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"hotelId":"lumen-sg","morningDate":"2026-05-30"}'
```

The original full-feed request also works. It generates an ad hoc report without changing SQLite.

```sh
node -e 'const {hotel, events} = require("./data/events.json");
const proseText = require("node:fs").readFileSync("data/night-logs.md", "utf8");
console.log(JSON.stringify({hotel, events, proseText, morningDate: "2026-05-30"}))' |
  curl -sS http://localhost:3000/handover -H "Authorization: Bearer $TOKEN" \
    -H 'Content-Type: application/json' --data-binary @-
```

Use a local calendar date and a fixed hotel offset such as `+08:00`. The service
includes events through 07:00 local time. It treats 23:00 the previous day as
the shift start. Undated times in prose use the shift ending date for ordering.
The response contains prioritized `items`, verbatim `sources` keyed by reference ID,
`warnings`, and `morningDate`. Render source strings as plain text.

The normalizer reuses the saved extraction when the hotel ID, offset, event
dates and types, and trimmed prose match. Changed inputs with nonempty prose
require the configured LLM. Issue matching uses room, type and topic rules.
Unfamiliar wording can split related updates or group unrelated issues.
Malformed requests return 400. Generation failures return 502.

## Local container and reviewer checks

The Docker build runs the tests and the production build. The first start
initializes an empty volume. Later starts apply migrations without replacing
the existing snapshot.

```sh
docker build -t lumen-handover:local .
docker run --rm -d --name lumen-review -p 127.0.0.1:3000:3000 \
  -v lumen-storage:/app/storage lumen-handover:local
TOKEN=$(docker exec lumen-review npm run --silent auth:token)
curl -fsS http://localhost:3000/handover -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"hotelId":"lumen-sg","morningDate":"2026-05-29"}'
```

Open http://localhost:3000 without credentials. Stop with `docker stop lumen-review`.
Use `docker exec lumen-review npm run db:sync` to deliberately refresh the sample.
To enable unseen prose, supply the model environment variables at container
startup. Keep secrets outside the image.

On 29 May, inspect the resolved corridor leak and its three sources. On 30 May,
check the four-passport backlog, the proposed damage fee and the unresolved
room 309 deposit. The original guest message for room 214 remains untrusted.

See [engineering decisions](DECISIONS.md) and [the conversation excerpt](AI-CONVERSATION.md).
