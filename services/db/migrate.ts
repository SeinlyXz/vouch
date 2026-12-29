import { readdirSync, readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { transaction } from "./database";

export function migrate(db: DatabaseSync) {
  const directory = "services/db/migrations";
  return transaction(db, () => {
    db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) STRICT`);
    const applied = db.prepare("SELECT 1 FROM schema_migrations WHERE name = ?");
    const record = db.prepare("INSERT INTO schema_migrations (name) VALUES (?)");
    const files = readdirSync(directory).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
    const added = [];
    for (const file of files) {
      if (applied.get(file)) continue;
      db.exec(readFileSync(`${directory}/${file}`, "utf8"));
      record.run(file);
      added.push(file);
    }
    return added;
  });
}
