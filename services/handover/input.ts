import type { Hotel, HotelEvent } from "../../types/event";

export type HandoverInput = {
  hotel: Omit<Hotel, "rooms"> & { rooms?: number };
  events: HotelEvent[];
  morningDate: string;
  proseText: string;
};

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === "string" && !!value.trim();
}

export function validDate(value: unknown): value is string {
  return text(value) && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}

function offset(value: unknown): value is string {
  return text(value) && /^(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.test(value);
}

function timestamp(value: unknown) {
  if (!text(value)) return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(Z|[+-]\d\d:\d\d)$/.exec(value);
  return match && validDate(match[1]) && offset(match[2]) && Number.isFinite(Date.parse(value));
}

export function validateFeed(body: unknown): asserts body is Omit<HandoverInput, "morningDate"> {
  if (!record(body) || !record(body.hotel) || !text(body.hotel.id) || !text(body.hotel.name)
    || !offset(body.hotel.timezone) || (body.hotel.rooms !== undefined &&
      (typeof body.hotel.rooms !== "number" || !Number.isInteger(body.hotel.rooms) || body.hotel.rooms < 1))) {
    throw new Error("Expected hotel id, name and timezone offset.");
  }
  if (typeof body.proseText !== "string" || !Array.isArray(body.events)) {
    throw new Error("Expected proseText string and events array.");
  }
  const ids = new Set<string>();
  for (const [index, row] of body.events.entries()) {
    if (!record(row) || !text(row.id) || ids.has(row.id) || !timestamp(row.timestamp)
      || !text(row.type) || !text(row.description) || !text(row.status)
      || !["pending", "unresolved", "resolved"].includes(row.status)
      || !(row.room === null || text(row.room)) || !(row.guest === null || text(row.guest))) {
      throw new Error(`Invalid event or duplicate ID at index ${index}.`);
    }
    ids.add(row.id);
  }
}

export function validate(body: unknown): asserts body is HandoverInput {
  validateFeed(body);
  if (!("morningDate" in body) || !validDate(body.morningDate)) {
    throw new Error("Invalid morningDate. Use YYYY-MM-DD.");
  }
}
