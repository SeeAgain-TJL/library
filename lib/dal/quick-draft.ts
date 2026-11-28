import "server-only";
import { and, asc, desc, eq, max } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { books, chapters, notes } from "@/lib/db/schema/library";
import { createId } from "@/lib/utils/id";
import { UNTITLED_NOTE } from "./notes";

/** A quick entry belongs to a private notebook and uses the regular Markdown editor. */
export function openQuickDraft(actor: string) {
  return db.transaction(
    (tx) => {
      const book = tx
        .select({ id: books.id })
        .from(books)
        .where(
          and(
            eq(books.userId, actor),
            eq(books.title, "随手记"),
            eq(books.visibility, "private"),
          ),
        )
        .orderBy(desc(books.updatedAt), asc(books.id))
        .get();
      const bookId = book?.id ?? createId();
      if (!book)
        tx.insert(books)
          .values({
            id: bookId,
            userId: actor,
            title: "随手记",
            slug: `jottings-${bookId.toLowerCase()}`,
            color: "#20524d",
            coverStyle: "minimal",
            visibility: "private",
          })
          .run();

      const chapter = tx
        .select({ id: chapters.id })
        .from(chapters)
        .where(eq(chapters.bookId, bookId))
        .orderBy(asc(chapters.position), asc(chapters.id))
        .get();
      const chapterId = chapter?.id ?? createId();
      if (!chapter)
        tx.insert(chapters)
          .values({ id: chapterId, bookId, title: "日常笔记" })
          .run();

      // A repeated press reopens the same blank page. A titled or written note is never touched.
      const blank = tx
        .select({ noteId: notes.id })
        .from(notes)
        .where(
          and(
            eq(notes.userId, actor),
            eq(notes.chapterId, chapterId),
            eq(notes.status, "draft"),
            eq(notes.title, UNTITLED_NOTE),
            eq(notes.content, ""),
          ),
        )
        .get();
      if (blank) return { bookId, ...blank };
      const last = tx
        .select({ position: max(notes.position) })
        .from(notes)
        .where(eq(notes.chapterId, chapterId))
        .get();
      const noteId = createId();
      tx.insert(notes)
        .values({
          id: noteId,
          bookId,
          chapterId,
          userId: actor,
          title: UNTITLED_NOTE,
          position: (last?.position ?? -1) + 1,
        })
        .run();
      return { bookId, noteId };
    },
    { behavior: "immediate" },
  );
}
