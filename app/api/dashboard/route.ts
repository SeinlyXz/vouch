import { latestMorning, loadFeed } from "../../../services/db/feed";
import { validDate } from "../../../services/handover/input";
import { reconcile, type Decision } from "../../../services/handover/reconcile";

// Public demo only. Never accept a hotel selector, arbitrary feed or model input.
const hotelId = "lumen-sg";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const date = params.get("morningDate");
  if (params.size > 1 || (params.size && !validDate(date))) {
    return Response.json({ error: "Expected an optional morningDate." }, { status: 400 });
  }

  const start = performance.now();
  try {
    const feed = loadFeed(hotelId);
    if (!feed) return Response.json({ error: "Demo hotel unavailable." }, { status: 404 });
    const morningDate = date ?? latestMorning(feed);
    const decisions: Decision[] = [];
    const report = reconcile({ ...feed, morningDate }, feed.prose, d => decisions.push(d));
    const ids = new Set(report.items.flatMap(item => item.refs));
    const sources = Object.fromEntries([...ids].map(id => [id, report.sources[id]]));
    console.info(JSON.stringify({ event: "dashboard.generated", hotel: hotelId, morningDate,
      durationMs: Math.round(performance.now() - start), decisions }));
    return Response.json({ ...report, sources, hotel: feed.hotel }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error(JSON.stringify({ event: "dashboard.failed", hotel: hotelId,
      morningDate: date ?? "latest", reason: error instanceof Error ? error.message : "Unknown error" }));
    return Response.json({ error: "Dashboard unavailable." }, { status: 503 });
  }
}
