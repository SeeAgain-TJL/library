import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import {
  drizzle,
  type BetterSQLite3Database,
} from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

/**
 * The ONLY module that knows the database driver.
 * Migrating to PostgreSQL means replacing this file (+ the schema dialect);
 * the data access layer (lib/dal) talks to `db` through Drizzle's query builder.
 */
export type DB = BetterSQLite3Database<typeof schema>;

export function resolveDatabasePath(): string {
  return path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.DATABASE_PATH || "./data/library.sqlite",
  );
}

function open(): { db: DB; sqlite: Database.Database } {
  const file = resolveDatabasePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("synchronous = NORMAL");
  return { db: drizzle(sqlite, { schema }), sqlite };
}

type Holder = { __libraryDb?: { db: DB; sqlite: Database.Database } };
const holder = globalThis as unknown as Holder;

/** Lazily opened singleton (survives dev HMR; never opened at build time unless used). */
export function getDb(): DB {
  if (!holder.__libraryDb) holder.__libraryDb = open();
  return holder.__libraryDb.db;
}

/** Test helper: close and forget the current connection. */
export function closeDb(): void {
  holder.__libraryDb?.sqlite.close();
  holder.__libraryDb = undefined;
}

/** Lazy proxy so modules can `import { db }` without opening the file on import. */
export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    const real = getDb() as unknown as Record<PropertyKey, unknown>;
    const value = real[prop];
    return typeof value === "function"
      ? (value as (...a: unknown[]) => unknown).bind(real)
      : value;
  },
});
