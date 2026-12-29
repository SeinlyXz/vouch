import { createHash } from "node:crypto";
import type { HotelEvent } from "../../types/event";

export function sourceKey(
  hotel: { id: string; timezone: string }, events: HotelEvent[], markdown: string,
) {
  const context = events.map(e => [e.timestamp.slice(0, 10), e.type]).sort();
  return createHash("sha256").update(JSON.stringify([
    hotel.id, hotel.timezone, context, markdown.trim(),
  ])).digest("hex");
}
