import saved from "../../output/night-logs.json";
import { sourceKey } from "../normalizer/cache";
import { normalizeNightLogs } from "../normalizer/normalizer";
import type { HandoverInput } from "./input";

export function readProse(input: Omit<HandoverInput, "morningDate">) {
  const { hotel, events, proseText } = input;
  if (sourceKey(hotel, events, proseText) !== saved.key) {
    return normalizeNightLogs(input, proseText);
  }
  // Revalidate cached fields and recover evidence from the request itself.
  const paragraphs = proseText.trim().split(/\r?\n\s*\r?\n/);
  return normalizeNightLogs(input, proseText, async () => ({
    events: saved.events.map(event => ({
      ...event, paragraph: paragraphs.indexOf(event.sourceText),
    })),
  }));
}
