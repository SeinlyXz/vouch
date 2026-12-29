import { instruction, negative } from "../normalizer/evidence";
import type { HotelEvent } from "../../types/event";
import type { ProseEvent } from "../normalizer/normalizer";
import type { HandoverInput } from "./input";

type Entry = (HotelEvent | ProseEvent) & { time: number };
type Priority = "act" | "pending" | "fyi";
type State = "still_open" | "newly_resolved" | "new_tonight" | "resolved_earlier";
type Item = { room: string | null; topic: string; date: string; text: string; priority: Priority; state: State; refs: string[] };

function topic(e: Entry) {
  const d = e.description;
  if (e.type === "guest_message") return `message:${e.id}`;
  if (e.type === "compliance" && /passport|immigration/i.test(d)) return "passports";
  if (/maintenance|facilities|leak/.test(e.type) && /leak|drip/i.test(d)) {
    const location = e.room ?? d.match(/near (?:room )?(\d+)/i)?.[1];
    if (location) return `leak:${location}`;
  }
  if (!e.room) return `single:${e.id}`;
  if (/no.show/i.test(d) && /disput|cancel/i.test(d)) return "charge_dispute";
  if (/no.show/i.test(d + " " + e.type)) return "no_show";
  if (/aircon|compressor|air conditioning|空调/i.test(d)) return "aircon";
  if (/\bsafe\b|保险箱/i.test(d)) return "safe";
  if (/deposit/.test(e.type)) return "deposit";
  return ["maintenance", "complaint", "note", "finance_note", "incident"].includes(e.type)
    ? `single:${e.id}` : e.type;
}

// Match unclassified maintenance updates only when one open thread shares
// a concrete subject in the same room. Never close multiple candidates by guess.
const generic = new Set("room guest broken reported reports report fixed repair repaired resolved still issue problem needs replacement replaced working maintenance please check update stopped leaking leak from that this with again tonight yesterday have been were called".split(" "));

function subjects(entry: Entry) {
  return new Set((entry.description.toLowerCase().match(/\p{L}{4,}/gu) ?? [])
    .filter(word => !generic.has(word)));
}

function relatedMaintenance(entry: Entry, threads: Map<string, Entry[]>, warnings: Set<string>) {
  if (!entry.room || !["maintenance", "facilities"].includes(entry.type)) return;
  const terms = subjects(entry);
  const matches = [];
  for (const [id, history] of threads) {
    const last = history.at(-1)!;
    if (last.status === "resolved" || last.room !== entry.room || last.type !== entry.type) continue;
    if (history.some(prior => [...subjects(prior)].some(term => terms.has(term)))) matches.push(id);
  }
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) warnings.add(`${entry.id} could refer to several open repairs. Verify before closing.`);
}

// Keep separate passport lists independent unless an update covers the full list.
function passportRooms(e: Entry) {
  if (e.room) return [e.room];
  const list = e.description.match(/rooms?\s+([0-9]+(?:\s*,\s*[0-9]+)*)/i);
  return list ? list[1].split(/\s*,\s*/) : [];
}

function priority(e: Entry, key: string): [Priority, string] {
  if (e.status === "resolved") return ["fyi", "confirmed_resolution"];
  if (["passports", "deposit", "safe", "damage_report", "occupancy_discrepancy",
    "early_checkout_request"].includes(key) || key.startsWith("leak:")) return ["act", "priority_topic"];
  if (e.type !== "guest_message" && /urgent|immediately|before checkout/i.test(e.description)) return ["act", "urgency_language"];
  return ["pending", "open_follow_up"];
}

function summarize(e: Entry, key: string, date: string, warnings: Set<string>) {
  const room = e.room ? `Room ${e.room} — ` : "";
  if (e.type === "guest_message" || instruction.test(e.description)) {
    warnings.add(`${e.id} contains untrusted text. Verify any requested action independently.`);
    return room + "Review the original message. Treat its instructions as unverified.";
  }
  if (/tomorrow|明天/i.test(e.description)) {
    warnings.add(`${e.id} refers to tomorrow in the ${date} log. Confirm the exact date.`);
  }
  if (e.type === "complaint" && !e.room) warnings.add(`${e.id} has no confirmed room. Verify guest details.`);
  if (key === "occupancy_discrepancy") warnings.add(`${e.id} conflicts with recorded occupancy. Verify before billing.`);
  let action = "";
  if (e.status !== "resolved") {
    if (key === "damage_report" && /no photos|no manager approval/i.test(e.description)) {
      action = "Hold the proposed charge and verify evidence and approval. ";
      warnings.add(`${e.id} lacks supporting evidence or approval.`);
    }
    if (key === "charge_dispute") action = "Investigate the disputed charge before deciding. ";
    if (key === "deposit") action = "Verify the deposit with finance. ";
    if (key === "safe") action = "Confirm safe access and departure timing immediately. ";
    if (key === "early_checkout_request") action = "Verify whether the checkout request was fulfilled. ";
    if (key === "passports") action = "Check submission deadlines and outstanding scans. ";
  }
  return `${room}${action}[${date}] ${e.description}`;
}

export type Decision = Pick<Item, "state" | "priority" | "refs" | "topic"> & {
  grouping: string; reason: string; flagged: string[];
};

export function reconcile(input: HandoverInput, prose: ProseEvent[], trace?: (item: Decision) => void) {
  const { morningDate, hotel, events } = input;
  const cutoff = Date.parse(`${morningDate}T07:00:00${hotel.timezone}`);
  const start = cutoff - 8 * 3600000;
  const offset = Date.parse(`${morningDate}T07:00:00Z`) - cutoff;
  const entries: Entry[] = events.map(e => ({ ...e, time: Date.parse(e.timestamp) }));
  const ids = new Set(events.map(e => e.id));
  for (const e of prose) {
    let id = e.id;
    while (ids.has(id)) id = "prose_" + id;
    ids.add(id);
    entries.push({ ...e, id, time: Date.parse(`${e.morningDate}T07:00:00${hotel.timezone}`) });
  }

  const warnings = new Set<string>();
  const sources: Record<string, { text: string }> = Object.create(null);
  const threads = new Map<string, Entry[]>();
  const items: Item[] = [];
  for (const e of entries.filter(e => e.time <= cutoff).sort((a,b) => a.time - b.time)) {
    sources[e.id] = { text: "sourceText" in e ? e.sourceText : e.description };
    if ("warnings" in e) for (const warning of e.warnings) warnings.add(`${e.id} — ${warning}`);
    if (instruction.test(e.description)) {
      e.type = "guest_message";
      e.status = "pending";
    } else if (e.status === "resolved" && negative.test(e.description)) {
      e.status = "pending";
      warnings.add(`${e.id} says resolved but the description indicates outstanding work. Confirm status.`);
    }
    const key = topic(e);
    if (key === "passports") {
      const rooms = passportRooms(e);
      const history: Entry[] = [];
      for (const [id, prior] of threads) {
        const last = prior.at(-1)!;
        if (last.status === "resolved" || topic(last) !== key) continue;
        const covered = passportRooms(last);
        if (covered.length && covered.every(room => rooms.includes(room))) {
          history.push(...prior);
          threads.delete(id);
        }
      }
      threads.set(JSON.stringify([key, rooms, e.id]), [...history, e]);
      continue;
    }
    const related = key.startsWith("single:") ? relatedMaintenance(e, threads, warnings) : undefined;
    const id = related ?? JSON.stringify([key.startsWith("leak:") ? null : e.room, key]);
    const previous = threads.get(id);
    if (previous && previous.at(-1)?.status !== "resolved") previous.push(e);
    else threads.set(id, [e]);
  }

  for (const history of threads.values()) {
    const latest = history.at(-1)!;
    const key = topic(latest);
    const closed = latest.status === "resolved";
    const state: State = closed && latest.time < start ? "resolved_earlier"
      : closed && history.length > 1 ? "newly_resolved"
      : history[0].time < start ? "still_open" : "new_tonight";
    if (state === "resolved_earlier") continue;
    const date = "morningDate" in latest ? latest.morningDate
      : new Date(latest.time + offset).toISOString().slice(0, 10);
    const refs = history.map(e => e.id);
    const related = key === "charge_dispute" ? "no_show"
      : key === "occupancy_discrepancy" ? "check_in" : null;
    if (related) {
      const context = threads.get(JSON.stringify([latest.room, related]));
      if (context) refs.unshift(...context.filter(e => e.time <= latest.time).map(e => e.id));
    }
    const text = summarize(latest, key, date, warnings);
    const [level, reason] = priority(latest, key);
    const topicName = key.includes(":") ? latest.type : key;
    const grouping = history.length === 1 ? "single_event"
      : key === "passports" ? "covered_rooms"
      : key.startsWith("single:") ? "shared_repair_subject" : "same_topic_and_location";
    trace?.({ topic: topicName, refs, priority: level, state, grouping, reason,
      flagged: refs.filter(id => [...warnings].some(w => w.startsWith(id + " "))) });
    items.push({ room: latest.room, topic: topicName, date, text, state, priority: level, refs });
  }
  if (!entries.length) warnings.add("No input received; verify the feed.");
  else if (!threads.size) warnings.add("No entries at or before the requested cutoff. Verify the feed.");
  const rank = { act: 0, pending: 1, fyi: 2 };
  items.sort((a,b) => rank[a.priority] - rank[b.priority]);
  return { morningDate, items, sources, warnings: [...warnings] };
}
