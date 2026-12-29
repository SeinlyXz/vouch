import type { DatabaseSync } from "node:sqlite";
import type { HotelEvent } from "../../types/event";
import type { HandoverInput } from "../handover/input";
import type { ProseEvent } from "../normalizer/normalizer";
import { openDatabase, transaction } from "./database";

export type Feed = Omit<HandoverInput, "morningDate">;

export function replaceFeed(db: DatabaseSync, feed: Feed, prose: ProseEvent[]) {
  const { hotel, events, proseText } = feed;
  transaction(db, () => {
    db.prepare(`INSERT INTO hotels (id, name, timezone, rooms, prose_text) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, timezone=excluded.timezone,
      rooms=excluded.rooms, prose_text=excluded.prose_text`)
      .run(hotel.id, hotel.name, hotel.timezone, hotel.rooms ?? null, proseText);
    db.prepare("DELETE FROM events WHERE hotel_id = ?").run(hotel.id);
    const insert = db.prepare(`INSERT INTO events
      (hotel_id, origin, id, position, timestamp, morning_date, type, room, guest,
       description, status, source_text, warnings) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    function save(event: HotelEvent | ProseEvent, position: number) {
      const log = "sourceText" in event ? event : null;
      insert.run(hotel.id, log ? "prose" : "system", event.id, position, event.timestamp,
        log?.morningDate ?? null, event.type, event.room, event.guest, event.description,
        event.status, log?.sourceText ?? null, JSON.stringify(log?.warnings ?? []));
    }
    events.forEach(save);
    prose.forEach(save);
  });
}

export function loadFeed(hotelId: string) {
  const db = openDatabase(true);
  try {
    return transaction(db, () => {
      const row = db.prepare("SELECT * FROM hotels WHERE id = ?").get(hotelId);
      if (!row) return null;
      const hotel = { id: hotelId, name: String(row.name), timezone: String(row.timezone),
        ...(row.rooms === null ? {} : { rooms: Number(row.rooms) }) };
      const fields = "id, timestamp, type, room, guest, description, status";
      const events = db.prepare(`SELECT ${fields} FROM events
        WHERE hotel_id = ? AND origin = 'system' ORDER BY position`).all(hotelId) as unknown as HotelEvent[];
      const logs = db.prepare(`SELECT ${fields}, morning_date AS morningDate,
        source_text AS sourceText, warnings FROM events
        WHERE hotel_id = ? AND origin = 'prose' ORDER BY position`).all(hotelId);
      const prose = logs.map(log => ({ ...log, warnings: JSON.parse(String(log.warnings)) })) as ProseEvent[];
      return { hotel, events, proseText: String(row.prose_text), prose };
    }, false);
  } finally {
    db.close();
  }
}

// Pick the first 07:00 local cutoff that includes the newest entry.
export function latestMorning(feed: NonNullable<ReturnType<typeof loadFeed>>) {
  const offset = Date.parse("2000-01-01T00:00:00Z")
    - Date.parse(`2000-01-01T00:00:00${feed.hotel.timezone}`);
  let latest = "";
  for (const event of feed.events) {
    const local = new Date(Date.parse(event.timestamp) + offset);
    if (local.toISOString().slice(11) > "07:00:00.000Z") local.setUTCDate(local.getUTCDate() + 1);
    const date = local.toISOString().slice(0, 10);
    if (date > latest) latest = date;
  }
  for (const event of feed.prose) {
    if (event.morningDate > latest) latest = event.morningDate;
  }
  return latest || new Date(Date.now() + offset).toISOString().slice(0, 10);
}
