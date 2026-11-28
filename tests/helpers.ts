import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { getDb } from "@/lib/db/client";
import { user } from "@/lib/db/schema/auth";
import { createId } from "@/lib/utils/id";

let migrated = false;
export function migrateTestDb() {
  if (migrated) return;
  migrate(getDb(), { migrationsFolder: path.resolve(__dirname, "../drizzle") });
  migrated = true;
}

export async function makeUser(username: string) {
  const id = crypto.randomUUID();
  await getDb()
    .insert(user)
    .values({
      id,
      name: username.toUpperCase(),
      email: `${username}@example.test`,
      username,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  return { id, username };
}

export const uid = () => createId(8);
