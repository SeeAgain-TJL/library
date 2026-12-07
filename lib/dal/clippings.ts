import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { clippings } from "@/lib/db/schema";
import { NotFoundError, ValidationError } from "./errors";

export const clippingPageSize = 20;
export function findLatestClipping(actor: string) {
  return db
    .select({
      id: clippings.id,
      body: clippings.body,
      source: clippings.source,
    })
    .from(clippings)
    .where(eq(clippings.userId, actor))
    .orderBy(desc(clippings.createdAt), desc(clippings.id))
    .get();
}
export function listClippings(actor: string, page: number) {
  return db
    .select({
      id: clippings.id,
      body: clippings.body,
      source: clippings.source,
      createdAt: clippings.createdAt,
    })
    .from(clippings)
    .where(eq(clippings.userId, actor))
    .orderBy(desc(clippings.createdAt), desc(clippings.id))
    .limit(clippingPageSize + 1)
    .offset((page - 1) * clippingPageSize);
}

export function findClipping(actor: string, id: string) {
  return db
    .select()
    .from(clippings)
    .where(and(eq(clippings.userId, actor), eq(clippings.id, id)))
    .limit(1);
}

export async function storeClipping(
  actor: string,
  id: string,
  entry: { body: string; source: string },
  editing: boolean,
) {
  const owned = and(eq(clippings.userId, actor), eq(clippings.id, id));
  if (editing) {
    const result = await db.update(clippings).set(entry).where(owned);
    if (!result.changes) throw new NotFoundError("摘抄");
    return;
  }
  const result = await db
    .insert(clippings)
    .values({ id, userId: actor, ...entry })
    .onConflictDoNothing({ target: clippings.id });
  if (!result.changes) {
    // Only acknowledge a replay if this reader already saved this exact entry.
    const saved = db
      .select({ body: clippings.body, source: clippings.source })
      .from(clippings)
      .where(owned)
      .get();
    if (saved?.body !== entry.body || saved.source !== entry.source) {
      throw new ValidationError("这次保存发生冲突，请再试一次。");
    }
  }
}

export async function deleteClipping(actor: string, id: string) {
  const result = await db
    .delete(clippings)
    .where(and(eq(clippings.userId, actor), eq(clippings.id, id)));
  if (!result.changes) throw new NotFoundError("摘抄");
}
