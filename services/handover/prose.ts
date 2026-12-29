import { createHash } from "node:crypto";
import saved from "../../output/night-logs.json";
import { sourceKey } from "../normalizer/cache";
import { normalizeNightLogs } from "../normalizer/normalizer";
import type { HandoverInput } from "./input";

// Only the reviewed fixture may supply translated text. Regenerated caches use verbatim evidence.
const reviewed = createHash("sha256").update(JSON.stringify(saved.events)).digest("hex")
  === "293775cadcc5971774915830a3c95847ead9b29a8b55eee2800623bb8e40aa99";

export function readProse(input: Omit<HandoverInput, "morningDate">, report?: (mode: string) => void) {
  const { hotel, events, proseText } = input;
  if (sourceKey(hotel, events, proseText) !== saved.key) {
    report?.(proseText.trim() ? "llm" : "empty");
    return normalizeNightLogs(input, proseText);
  }
  report?.("saved");
  // Revalidate cached fields and recover evidence from the request itself.
  const paragraphs = proseText.trim().split(/\r?\n\s*\r?\n/);
  return normalizeNightLogs(input, proseText, async () => ({
    events: saved.events.map(event => ({
      ...event, paragraph: paragraphs.indexOf(event.sourceText),
    })),
  }), reviewed);
}
