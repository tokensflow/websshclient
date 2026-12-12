// The self-hosted server's only state on disk: an SQLite file in DATA_DIR
// holding each client IP's connection count for today, so a restart does not
// reset the daily cap. It stores no hosts, usernames, or terminal data.
// Uses Node's built-in node:sqlite, so there is no database server or package.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const DB_FILE = "webssh.db";

/** @param {string} dataDir */
export function openStore(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, DB_FILE));
  db.exec(`CREATE TABLE IF NOT EXISTS daily_connections (
    ip TEXT NOT NULL,
    day TEXT NOT NULL,
    count INTEGER NOT NULL,
    PRIMARY KEY (ip, day)
  )`);
  const select = db.prepare("SELECT ip, day, count FROM daily_connections WHERE day = ?");
  const upsert = db.prepare(
    "INSERT INTO daily_connections (ip, day, count) VALUES (?, ?, ?) ON CONFLICT (ip, day) DO UPDATE SET count = excluded.count",
  );
  const prune = db.prepare("DELETE FROM daily_connections WHERE day < ?");
  return {
    /** @param {string} day YYYY-MM-DD @returns {{ip: string, day: string, count: number}[]} */
    dailyCounts: (day) => /** @type {any} */ (select.all(day)),
    /** @param {string} ip @param {string} day @param {number} count */
    saveDailyCount: (ip, day, count) => void upsert.run(ip, day, count),
    /** @param {string} day */
    pruneBefore: (day) => void prune.run(day),
  };
}
