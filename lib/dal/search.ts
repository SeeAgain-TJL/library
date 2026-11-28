import "server-only";
import { and, desc, eq, or, sql, type SQL } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import { db } from "@/lib/db/client";
import { user } from "@/lib/db/schema/auth";
import { books, notes } from "@/lib/db/schema/library";
import { escapeLike, toPlainText } from "@/lib/utils/text";
import { listPublicBooksByIds, type BookSummary } from "./books";

/** Case-insensitive (ASCII) substring match with LIKE wildcards escaped. */
export function containsText(column: SQLiteColumn, term: string): SQL {
  return sql`${column} LIKE ${"%" + escapeLike(term) + "%"} ESCAPE '\\'`;
}

export type NoteHit = {
  id: string;
  title: string;
  snippet: string;
  bookTitle: string;
  bookSlug: string;
  bookColor: string;
  authorUsername: string;
  authorName: string;
  publishedAt: Date | null;
};

function snippetAround(content: string, term: string, radius = 60): string {
  const text = toPlainText(content);
  const at = text.toLowerCase().indexOf(term.toLowerCase());
  if (at < 0)
    return text.slice(0, radius * 2) + (text.length > radius * 2 ? "…" : "");
  const start = Math.max(0, at - radius);
  const end = Math.min(text.length, at + term.length + radius);
  return (
    (start > 0 ? "…" : "") +
    text.slice(start, end) +
    (end < text.length ? "…" : "")
  );
}

/**
 * Public search. Only public books, and only published notes inside public books —
 * private titles, covers, chapters and drafts can never appear here.
 */
export async function searchPublic(
  rawQuery: string,
  limit = 24,
): Promise<{ books: BookSummary[]; notes: NoteHit[] }> {
  const term = rawQuery.trim().slice(0, 100);
  if (!term) return { books: [], notes: [] };

  const bookIds = await db
    .select({ id: books.id })
    .from(books)
    .where(
      and(
        eq(books.visibility, "public"),
        or(
          containsText(books.title, term),
          containsText(books.description, term),
        ),
      ),
    )
    .orderBy(desc(books.updatedAt))
    .limit(limit);
  const bookHits = await listPublicBooksByIds(bookIds.map((b) => b.id));

  const noteRows = await db
    .select({
      id: notes.id,
      title: notes.title,
      content: notes.content,
      bookTitle: books.title,
      bookSlug: books.slug,
      bookColor: books.color,
      authorUsername: user.username,
      authorName: user.name,
      publishedAt: notes.publishedAt,
    })
    .from(notes)
    .innerJoin(books, eq(books.id, notes.bookId))
    .innerJoin(user, eq(user.id, books.userId))
    .where(
      and(
        eq(books.visibility, "public"),
        eq(notes.status, "published"),
        or(containsText(notes.title, term), containsText(notes.content, term)),
      ),
    )
    .orderBy(desc(notes.publishedAt))
    .limit(limit);

  return {
    books: bookHits,
    notes: noteRows.map(({ content, ...r }) => ({
      ...r,
      snippet: snippetAround(content, term),
    })),
  };
}
