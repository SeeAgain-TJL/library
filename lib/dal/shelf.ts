import "server-only";
import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { books, chapters, notes } from "@/lib/db/schema/library";

export type ShelfEntry = {
  id: string;
  title: string;
  chapter: string;
  excerpt: string;
};

/** Only the personal library passes its authenticated owner ID. All other shelves are public. */
export function shelfEntries(
  ids: string[],
  ownerId?: string,
): Record<string, ShelfEntry[]> {
  if (!ids.length) return {};
  const ranked = db
    .select({
      bookId: sql<string>`${books.id}`.as("shelf_book_id"),
      id: sql<string>`${notes.id}`.as("shelf_note_id"),
      title: sql<string>`${notes.title}`.as("note_title"),
      chapter: sql<string>`${chapters.title}`.as("chapter_title"),
      excerpt: notes.excerpt,
      rank: sql<number>`row_number() over(partition by ${books.id} order by ${chapters.position}, ${chapters.createdAt}, ${notes.position}, ${notes.createdAt}, ${notes.id})`.as(
        "entry_rank",
      ),
    })
    .from(books)
    .innerJoin(notes, eq(books.id, notes.bookId))
    .innerJoin(chapters, eq(chapters.id, notes.chapterId))
    .where(
      and(
        inArray(books.id, ids),
        ownerId
          ? and(eq(books.userId, ownerId), eq(notes.userId, ownerId))
          : and(eq(books.visibility, "public"), eq(notes.status, "published")),
      ),
    )
    .as("ranked_notes");
  const result: Record<string, ShelfEntry[]> = {};
  for (const row of db
    .select()
    .from(ranked)
    .where(lte(ranked.rank, 3))
    .orderBy(asc(ranked.bookId), asc(ranked.rank))
    .all()) {
    (result[row.bookId] ??= []).push({
      id: row.id,
      title: row.title,
      chapter: row.chapter,
      excerpt: row.excerpt,
    });
  }
  return result;
}
