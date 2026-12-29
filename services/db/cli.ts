import { readFileSync } from "node:fs";
import { validateFeed } from "../handover/input";
import { readProse } from "../handover/prose";
import { openDatabase } from "./database";
import { replaceFeed } from "./feed";
import { migrate } from "./migrate";

async function main() {
  const [, , command, json = "data/events.json", markdown = process.argv[3] ? "-" : "data/night-logs.md"] = process.argv;
  if (command !== "migrate" && command !== "sync") throw new Error("Expected migrate or sync");
  const db = openDatabase();
  try {
    console.log(JSON.stringify({ migrations: migrate(db) }));
    if (command === "migrate") return;
    const { hotel, events } = JSON.parse(readFileSync(json, "utf8"));
    const feed = { hotel, events, proseText: markdown === "-" ? "" : readFileSync(markdown, "utf8") };
    validateFeed(feed);
    const prose = await readProse(feed);
    replaceFeed(db, feed, prose);
    console.log(JSON.stringify({ hotel: hotel.id, events: events.length, prose: prose.length }));
  } finally {
    db.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
