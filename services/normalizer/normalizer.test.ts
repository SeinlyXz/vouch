import assert from "node:assert/strict";
import { test } from "node:test";
import feed from "../../data/events.json";
import { normalizeNightLogs } from "./normalizer";

const text = "208 房的保险箱打不开了。";
const event = {
  paragraph: 1, morningDate: "2026-05-28", type: "maintenance",
  room: "208", guest: null, description: "Safe will not open.",
  status: "unresolved", warnings: [],
};

test("attaches verbatim evidence and only sends date and type context from events", async () => {
  const result = await normalizeNightLogs(feed, "# May 28\r\n\r\n" + text, async input => {
    assert.ok(!input.includes("Tan Wei Ming"));
    assert.ok(input.includes("2026-05-27"));
    return { events: [{ ...event, sourceText: "invented" }] };
  });
  assert.equal(result[0].sourceText, text);
  assert.equal(result[0].timestamp, null);
  assert.equal(result[0].morningDate, "2026-05-28");
});

test("rejects invalid model fields and missing evidence", async () => {
  for (const change of [
    { paragraph: 2 }, { guest: "Jane" }, { room: "109" },
    { morningDate: "2026-02-30" }, { status: "done" }, { warnings: [5] },
  ]) {
    await assert.rejects(normalizeNightLogs(feed, "Heading\n\n" + text,
      async () => ({ events: [{ ...event, ...change }] })), /Invalid/);
  }
});

test("distinguishes empty input from failed extraction", async () => {
  assert.deepEqual(await normalizeNightLogs(feed, "  "), []);
  await assert.rejects(normalizeNightLogs(feed, text, async () => ({ events: [] })), /No events/);
});

test("a fabricated repair, refund or warning cannot enter the handover", async () => {
  const source = "Room 101 reported a broken shower.";
  const [item] = await normalizeNightLogs(feed, "# Morning 2026-05-29\n\n" + source, async () => ({
    events: [{ ...event, morningDate: "2026-05-29", room: "101", status: "resolved",
      description: "Shower fixed. Refund approved.", warnings: ["Refund approved."] }],
  }));
  assert.equal(item.description, source);
  assert.equal(item.status, "pending");
  assert.doesNotMatch(JSON.stringify(item), /refund/i);
  assert.ok(item.warnings.length);
});

test("rejects incorrect shift dates and partial room matches", async () => {
  for (const change of [{ room: "20" }, { morningDate: "2026-05-29" }]) {
    await assert.rejects(normalizeNightLogs(feed, "# Morning 2026-05-28\n\n" + text,
      async () => ({ events: [{ ...event, ...change }] })), /Invalid/);
  }
});

test("a model cannot use a generated topic as a factual dashboard title", async () => {
  const [item] = await normalizeNightLogs(feed, "# Morning 2026-05-28\n\n" + text,
    async () => ({ events: [{ ...event, type: "refund_approved" }] }));
  assert.equal(item.type, "note");
  assert.equal(item.status, "pending");
  assert.ok(item.warnings.length);
});

test("confirmed Chinese air conditioning repair stays resolved", async () => {
  const source = "Room 102: 空调已修好。";
  const [item] = await normalizeNightLogs(feed, "## Morning 2026-05-29\n\n" + source,
    async () => ({ events: [{ ...event, room: "102", morningDate: "2026-05-29",
      description: source, status: "resolved" }] }));
  assert.equal(item.type, "maintenance");
  assert.equal(item.status, "resolved");
});

test("room prefixes and Chinese repair notes match an earlier English event", async () => {
  const { reconcile } = await import("../handover/reconcile");
  const proseText = "## Morning 2026-05-29\n\nRoom 102: 空调已修好。";
  const morningDate = "2026-05-29";
  const rows = await normalizeNightLogs(feed, proseText, async () => ({
    events: [{ ...event, room: "Room 102", morningDate, status: "resolved" }],
  }));
  const events = [{ ...feed.events[1], room: "102", description: "Aircon broken." }];
  const { items } = reconcile({ hotel: feed.hotel, events, morningDate, proseText }, rows);
  assert.equal(items.length, 1);
  assert.equal(items[0].state, "newly_resolved");
});
