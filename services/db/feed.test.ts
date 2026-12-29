import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { GET } from "../../app/api/dashboard/route";
import { POST } from "../../app/handover/route";
import feed from "../../data/events.json";
import { demoToken } from "../auth/demo";
import { readProse } from "../handover/prose";
import { openDatabase } from "./database";
import { loadFeed, replaceFeed } from "./feed";
import { migrate } from "./migrate";

function request(body: unknown, token = demoToken) {
  return POST(new Request("http://localhost/handover", {
    method: "POST", body: JSON.stringify(body),
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  }));
}

test("both request formats require the pinned JWT before parsing or storage access", async () => {
  for (const token of ["", "invalid", demoToken.slice(0,-3) + "xxx"]) {
    for (const body of [{ hotelId: "missing" }, { ...feed, proseText: "" }]) {
      const response = await request(body, token);
      assert.equal(response.status, 401);
      assert.equal(response.headers.get("www-authenticate"), "Bearer");
    }
  }
});

test("SQLite persists complete snapshots, isolates hotels and rolls back failed imports", async t => {
  const directory = mkdtempSync(join(tmpdir(), "handover-"));
  const previous = process.env.HANDOVER_DB;
  process.env.HANDOVER_DB = join(directory, "test.sqlite");
  t.after(() => {
    if (previous === undefined) delete process.env.HANDOVER_DB;
    else process.env.HANDOVER_DB = previous;
    rmSync(directory, { recursive: true });
  });
  const input = { ...feed, proseText: readFileSync("data/night-logs.md", "utf8") };
  const prose = await readProse(input);
  const hotelId = input.hotel.id;
  const db = openDatabase();
  try {
    assert.ok(migrate(db).length);
    assert.deepEqual(migrate(db), []);
    replaceFeed(db, input, prose);
    replaceFeed(db, input, prose);
    const other = { ...input, hotel: { ...input.hotel, id: "second" } };
    replaceFeed(db, other, prose);
    replaceFeed(db, { ...other, events: [input.events[0]], proseText: "" }, []);
    assert.throws(() => replaceFeed(db, { ...input, events: [input.events[0], input.events[0]] }, []));
  } finally {
    db.close();
  }
  assert.equal(loadFeed("second")?.events.length, 1);
  assert.equal(loadFeed(hotelId)?.events.length, feed.events.length);
  assert.equal(loadFeed(hotelId)?.prose.length, prose.length);
  assert.equal((await request({ hotelId: "missing" })).status, 404);
  assert.equal((await request({ hotelId, morningDate: "invalid" })).status, 400);
  assert.equal((await request({ hotelId, events: [] })).status, 400);
  const latest = await (await request({ hotelId })).json();
  assert.equal(latest.morningDate, "2026-05-30");
  const dashboard = (query = "") => GET(new Request("http://localhost/api/dashboard" + query));
  assert.equal(dashboard("?hotelId=second").status, 400);
  assert.equal(dashboard("?morningDate=bad").status, 400);
  const demo = await dashboard().json();
  assert.deepEqual(demo.items, latest.items);
  assert.equal(demo.hotel.id, hotelId);
  assert.ok(!demo.sources.evt_0001);
  const previousDay = await dashboard("?morningDate=2026-05-29").json();
  assert.equal(previousDay.morningDate, "2026-05-29");
  assert.ok(!previousDay.sources.evt_0019);
  for (const morningDate of ["2026-05-29", "2026-05-30"]) {
    const { hotel, ...stored } = await (await request({ hotelId, morningDate })).json();
    assert.deepEqual(hotel, input.hotel);
    assert.deepEqual(stored, await (await request({ ...input, morningDate })).json());
  }
});
