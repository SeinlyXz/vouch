import { sourceKey } from "./cache";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { normalizeNightLogs } from "./normalizer";

async function main() {
  const feed = JSON.parse(await readFile("data/events.json", "utf8"));
  const markdown = await readFile("data/night-logs.md", "utf8");
  const events = await normalizeNightLogs(feed, markdown);
  const key = sourceKey(feed.hotel, feed.events, markdown);
  await mkdir("output", { recursive: true });
  const output = "output/night-logs.json";
  const temporary = `${output}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify({ hotel: feed.hotel, key, events }, null, 2) + "\n");
  await rename(temporary, output);
  console.log(`Wrote ${events.length} events to ${output}`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
