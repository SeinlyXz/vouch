import { extractWithLLM } from "./llm";
import type { Hotel, HotelEvent } from "../../types/event";

export type ProseEvent = Omit<HotelEvent, "timestamp"> & {
  timestamp: null;
  morningDate: string;
  sourceText: string;
  warnings: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

function supported(value: unknown, source: string): value is string | null {
  return value === null || (typeof value === "string" && !!value.trim() && source.includes(value));
}

export async function normalizeNightLogs(
  feed: { hotel: Pick<Hotel, "timezone">; events: HotelEvent[] },
  markdown: string,
  extract = extractWithLLM,
): Promise<ProseEvent[]> {
  if (!markdown.trim()) return [];
  const paragraphs = markdown.trim().split(/\r?\n\s*\r?\n/);
  const result = await extract(JSON.stringify({
    timezone: feed.hotel.timezone,
    eventDates: [...new Set(feed.events.map(event => event.timestamp.slice(0, 10)))],
    types: [...new Set(feed.events.map(event => event.type))],
    paragraphs: paragraphs.map((text, index) => ({ index, text })),
  }));
  if (!isRecord(result) || !Array.isArray(result.events) || !result.events.length) {
    throw new Error("No events extracted from nonempty night log");
  }

  return result.events.map((row: unknown, index): ProseEvent => {
    if (!isRecord(row)) throw new Error(`Invalid prose event ${index}`);
    const { paragraph, morningDate, type, room, guest, description, status, warnings } = row;
    const sourceText = typeof paragraph === "number" && Number.isInteger(paragraph)
      ? paragraphs[paragraph] : undefined;
    if (!sourceText || !isDate(morningDate)
      || typeof type !== "string" || !/^[a-z][a-z0-9_]*$/.test(type)
      || !supported(room, sourceText) || !supported(guest, sourceText)
      || typeof description !== "string" || !description.trim()
      || (status !== "pending" && status !== "resolved" && status !== "unresolved")
      || !Array.isArray(warnings) || !warnings.every(w => typeof w === "string")) {
      throw new Error(`Invalid or unsupported prose event ${index}`);
    }
    return {
      id: `prose_${index + 1}`, timestamp: null, morningDate, type, room, guest,
      description, status, sourceText, warnings,
    };
  });
}
