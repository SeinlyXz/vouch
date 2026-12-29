import { demoToken } from "../auth/demo";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { POST } from "../../app/handover/route";
import feed from "../../data/events.json";
import type { reconcile } from "./reconcile";

const proseText = readFileSync("data/night-logs.md", "utf8");
const empty = { hotel: feed.hotel, morningDate: "2026-05-30", events: [], proseText: "" };

function post(body: unknown) {
  return POST(new Request("http://localhost/handover", {
    method: "POST", headers: { Authorization: `Bearer ${demoToken}` }, body: typeof body === "string" ? body : JSON.stringify(body),
  }));
}

async function generate(body: unknown) {
  const response = await post(body);
  assert.equal(response.status, 200);
  const result: ReturnType<typeof reconcile> = await response.json();
  for (const item of result.items) {
    assert.ok(item.refs.length);
    for (const id of item.refs) assert.ok(result.sources[id].text);
  }
  return result;
}

test("May 29 closes the corridor leak and opens a separate charge dispute", async () => {
  const { items, sources } = await generate({ ...feed, proseText, morningDate: "2026-05-29" });
  const leak = items.find(i => i.refs.includes("evt_0013"));
  assert.equal(leak?.state, "newly_resolved");
  assert.deepEqual(leak?.refs, ["evt_0008", "prose_3", "evt_0013"]);
  assert.ok(proseText.includes(sources.prose_3.text));
  const dispute = items.find(i => i.refs.includes("evt_0012"));
  assert.equal(dispute?.state, "new_tonight");
  assert.ok(dispute?.refs.includes("prose_4"));
  assert.ok(!sources.evt_0014 && !sources.evt_0018);
});

test("May 30 retains open issues, flags ambiguity and isolates guest instructions", async () => {
  const { items, warnings, sources } = await generate({ ...feed, proseText, morningDate: "2026-05-30" });
  assert.equal(items[0].priority, "act");
  assert.ok(!items.some(i => i.refs.includes("evt_0013")));
  assert.equal(items.find(i => i.refs.includes("evt_0014"))?.state, "still_open");
  assert.equal(items.find(i => i.refs.includes("evt_0023"))?.priority, "act");
  assert.ok(warnings.some(w => w.includes("evt_0014")));
  assert.ok(sources.evt_0026.text.includes("1000"));
  assert.ok(!items.some(i => i.text.includes("1000")));
  assert.ok(items.some(i => i.refs.includes("evt_0024") && i.refs.includes("prose_7")));
});

test("includes 07:00 local exactly and excludes later events", async () => {
  const event = { ...feed.events[0], timestamp: "2026-05-29T23:00:00Z", description: "<b>test</b>" };
  const { sources } = await generate({ ...empty, events: [event,
    { ...event, id: "late", timestamp: "2026-05-29T23:00:00.001Z" }] });
  assert.equal(sources[event.id].text, event.description);
  assert.ok(!sources.late);
});

test("warns for empty input and rejects invalid requests", async () => {
  assert.ok((await generate(empty)).warnings.length);
  for (const body of ["{", { ...empty, morningDate: "2026-02-30" }, { ...empty, proseText: 1 },
    { ...empty, events: [{ ...feed.events[0], timestamp: "2026-02-30T00:00:00Z" }] },
    { ...empty, events: [{ ...feed.events[0], room: 123 }] }]) {
    assert.equal((await post(body)).status, 400);
  }
});

test("failed extraction never returns a successful empty handover", async () => {
  const key = process.env.OPENAI_API_KEY;
  try {
    delete process.env.OPENAI_API_KEY;
    assert.equal((await post({ ...empty, proseText: "A different night" })).status, 502);
  } finally {
    if (key !== undefined) process.env.OPENAI_API_KEY = key;
  }
});

test("a repaired shower closes only the matching open issue", async () => {
  const issue = { ...feed.events[1], room: "101", guest: null, description: "Shower broken." };
  const events = [
    { ...issue, id: "repair", timestamp: "2026-05-30T01:00:00+08:00", status: "resolved", description: "Shower repaired." },
    { ...issue, id: "shower" }, { ...issue, id: "window", description: "Window broken." },
    { ...issue, id: "other", room: "102" },
  ];
  const { items } = await generate({ ...empty, events });
  const repair = items.find(i => i.refs.includes("repair"));
  assert.equal(repair?.state, "newly_resolved");
  assert.deepEqual(repair?.refs, ["shower", "repair"]);
  assert.equal(items.filter(i => i.state === "still_open").length, 2);
});

test("a contradictory resolution stays open and carries a warning", async () => {
  const event = { ...feed.events[1], id: "bad", status: "resolved", description: "Shower still not fixed." };
  const result = await generate({ ...empty, events: [event] });
  assert.equal(result.items[0]?.state, "still_open");
  assert.ok(result.warnings.some(w => w.includes("bad")));
});

test("decision logs identify evidence and grouping without guest text", async () => {
  const lines: string[] = [];
  const log = console.info;
  try {
    console.info = line => lines.push(line);
    await generate({ ...feed, proseText, morningDate: "2026-05-30" });
  } finally {
    console.info = log;
  }
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.mode, "saved");
  assert.equal(entry.hotel, feed.hotel.id);
  assert.ok(entry.durationMs >= 0);
  assert.ok(lines[0].includes("covered_rooms"));
  assert.ok(lines[0].includes("evt_0019"));
  assert.doesNotMatch(lines[0], /Jaydeep|goodwill credit|Bearer/);
});
