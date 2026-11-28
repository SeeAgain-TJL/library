// Applies Drizzle SQL migrations from ./drizzle to the SQLite database.
// Plain JS on purpose: runs in production without tsx/drizzle-kit.
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

try {
  process.loadEnvFile?.(".env.local");
} catch {}
try {
  process.loadEnvFile?.(".env");
} catch {}

const file = path.resolve(
  process.cwd(),
  process.env.DATABASE_PATH || "./data/library.sqlite",
);
fs.mkdirSync(path.dirname(file), { recursive: true });

const sqlite = new Database(file);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

migrate(drizzle(sqlite), {
  migrationsFolder: path.resolve(process.cwd(), "drizzle"),
});
console.log("Migrations applied to", file);
sqlite.close();
