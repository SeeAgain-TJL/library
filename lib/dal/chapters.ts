import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { books, chapters, type ChapterRow } from "@/lib/db/schema/library";
import { createId } from "@/lib/utils/id";
import { getOwnedBook, touchBook } from "./books";
import { NotFoundError } from "./errors";

/** Chapter owned by the actor (ownership via its book), or NotFoundError. */
export async function getOwnedChapter(
  actorId: string,
  chapterId: string,
): Promise<ChapterRow> {
  const [row] = await db
    .select({
      id: chapters.id,
      bookId: chapters.bookId,
      title: chapters.title,
      position: chapters.position,
      createdAt: chapters.createdAt,
      updatedAt: chapters.updatedAt,
    })
    .from(chapters)
    .innerJoin(books, eq(books.id, chapters.bookId))
    .where(and(eq(chapters.id, chapterId), eq(books.userId, actorId)))
    .limit(1);
  if (!row) throw new NotFoundError("章节");
  return row;
}

export async function createChapter(
  actorId: string,
  bookId: string,
  title: string,
): Promise<ChapterRow> {
  await getOwnedBook(actorId, bookId);
  const [{ maxPos }] = await db
    .select({ maxPos: sql<number | null>`max(${chapters.position})` })
    .from(chapters)
    .where(eq(chapters.bookId, bookId));
  const now = new Date();
  const [row] = await db
    .insert(chapters)
    .values({
      id: createId(),
      bookId,
      title,
      position: (maxPos ?? -1) + 1,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  await touchBook(bookId);
  return row;
}

export async function renameChapter(
  actorId: string,
  chapterId: string,
  title: string,
): Promise<void> {
  const ch = await getOwnedChapter(actorId, chapterId);
  await db
    .update(chapters)
    .set({ title, updatedAt: new Date() })
    .where(eq(chapters.id, ch.id));
  await touchBook(ch.bookId);
}

export async function deleteChapter(
  actorId: string,
  chapterId: string,
): Promise<void> {
  const ch = await getOwnedChapter(actorId, chapterId);
  await db.delete(chapters).where(eq(chapters.id, ch.id)); // notes cascade
  await touchBook(ch.bookId);
}

/** Swap with the neighbour above/below and renumber positions 0..n-1. */
export async function moveChapter(
  actorId: string,
  chapterId: string,
  direction: "up" | "down",
): Promise<void> {
  const ch = await getOwnedChapter(actorId, chapterId);
  const siblings = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(eq(chapters.bookId, ch.bookId))
    .orderBy(asc(chapters.position), asc(chapters.createdAt));
  const ids = siblings.map((s) => s.id);
  const i = ids.indexOf(ch.id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  for (let k = 0; k < ids.length; k++) {
    await db
      .update(chapters)
      .set({ position: k })
      .where(eq(chapters.id, ids[k]));
  }
  await touchBook(ch.bookId);
}
