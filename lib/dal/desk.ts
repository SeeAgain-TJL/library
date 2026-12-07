import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { books, notes } from "@/lib/db/schema/library";

export function listOwnRecentNotes(actor: string, limit = 3) {
  return db
    .select({
      id: notes.id,
      bookId: books.id,
      title: notes.title,
      bookTitle: books.title,
      excerpt: notes.excerpt,
      updatedAt: notes.updatedAt,
    })
    .from(notes)
    .innerJoin(books, eq(books.id, notes.bookId))
    .where(and(eq(notes.userId, actor), eq(books.userId, actor)))
    .orderBy(desc(notes.updatedAt), desc(notes.id))
    .limit(limit);
}
