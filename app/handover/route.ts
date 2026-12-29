import { authorized } from "../../services/auth/verify";
import { latestMorning, loadFeed } from "../../services/db/feed";
import { validDate, validate, type HandoverInput } from "../../services/handover/input";
import { readProse } from "../../services/handover/prose";
import { reconcile, type Decision } from "../../services/handover/reconcile";
import type { ProseEvent } from "../../services/normalizer/normalizer";

function json(data: unknown, status = 200) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (status === 401) headers.set("WWW-Authenticate", "Bearer");
  return Response.json(data, { status, headers });
}

export async function POST(request: Request) {
  const start = performance.now();
  const requestId = crypto.randomUUID();
  const elapsed = () => Math.round(performance.now() - start);
  if (!await authorized(request)) {
    console.warn(JSON.stringify({ event: "handover.denied", requestId, stage: "auth", durationMs: elapsed() }));
    return json({ error: "Valid bearer token required." }, 401);
  }

  let input: HandoverInput;
  let prose: ProseEvent[] | undefined;
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && "hotelId" in body) {
      const date = "morningDate" in body ? body.morningDate : undefined;
      if (typeof body.hotelId !== "string" || !body.hotelId.trim()
        || (date !== undefined && !validDate(date))
        || Object.keys(body).some(key => !["hotelId", "morningDate"].includes(key))) {
        return json({ error: "Expected hotelId and optional morningDate." }, 400);
      }
      try {
        const stored = loadFeed(body.hotelId);
        if (!stored) return json({ error: "Hotel not found." }, 404);
        input = { ...stored, morningDate: date ?? latestMorning(stored) };
        prose = stored.prose;
      } catch (error) {
        console.error(JSON.stringify({ event: "handover.storage_failed", requestId, durationMs: elapsed(), hotel: body.hotelId,
          morningDate: date ?? "latest", reason: error instanceof Error ? error.message : "Storage error" }));
        return json({ error: "Handover storage unavailable." }, 503);
      }
    } else {
      validate(body);
      input = body;
    }
  } catch (error) {
    const reason = error instanceof SyntaxError ? "Malformed JSON" :
      error instanceof Error ? error.message : "Invalid input";
    console.warn(JSON.stringify({ event: "handover.invalid", requestId, stage: "validation", durationMs: elapsed(), reason }));
    return json({ error: reason }, 400);
  }

  const context = { requestId, hotel: input.hotel.id, morningDate: input.morningDate };
  let mode = "sqlite";
  let stage = "normalization";
  try {
    const logs = prose ?? await readProse(input, source => { mode = source; });
    stage = "reconciliation";
    const decisions: Decision[] = [];
    const result = reconcile(input, logs, decision => decisions.push(decision));
    console.info(JSON.stringify({ ...context, event: "handover.generated",
      mode, durationMs: elapsed(), items: result.items.length, warnings: result.warnings.length, decisions }));
    return json(prose ? { ...result, hotel: input.hotel } : result);
  } catch (error) {
    const reason = error instanceof SyntaxError ? "Invalid model JSON"
      : error instanceof Error ? error.message : "Unknown generation error";
    console.error(JSON.stringify({ ...context, event: "handover.failed", stage, mode, durationMs: elapsed(), reason }));
    return json({ error: "Handover generation failed. Retry or check the input feed." }, 502);
  }
}
