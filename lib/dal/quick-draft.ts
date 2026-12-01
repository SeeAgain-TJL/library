import "server-only";
import { and, asc, desc, eq, max, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { books, chapters, notes } from "@/lib/db/schema/library";
import { createId } from "@/lib/utils/id";
import { countWords, excerpt, toPlainText } from "@/lib/utils/text";
import { ValidationError } from "./errors";
import { UNTITLED_NOTE } from "./notes";

/** A quick entry belongs to a private notebook and uses the regular Markdown editor. */
export function openQuickDraft(actor: string, captureId?: string) {
  return db.transaction(
    (tx) => {
      if (captureId) {
        const existing = tx
          .select({
            bookId: notes.bookId,
            noteId: notes.id,
            status: notes.status,
            visibility: books.visibility,
            owner: notes.userId,
          })
          .from(notes)
          .innerJoin(books, eq(books.id, notes.bookId))
          .where(eq(notes.id, captureId))
          .get();
        if (existing) {
          if (
            existing.owner !== actor ||
            existing.status !== "draft" ||
            existing.visibility !== "private"
          )
            throw new ValidationError("这张记录纸已不可用，请重新开始一笔。");
          return { bookId: existing.bookId, noteId: existing.noteId };
        }
      }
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
      const blank =
        !captureId &&
        tx
          .select({ noteId: notes.id })
          .from(notes)
          .where(
            and(
              eq(notes.userId, actor),
              eq(notes.chapterId, chapterId),
              eq(notes.status, "draft"),
              eq(notes.title, UNTITLED_NOTE),
              eq(notes.content, ""),
              sql`substr(${notes.id}, 1, 3) != 'qc_'`,
            ),
          )
          .get();
      if (blank) return { bookId, ...blank };
      const last = tx
        .select({ position: max(notes.position) })
        .from(notes)
        .where(eq(notes.chapterId, chapterId))
        .get();
      const noteId = captureId ?? createId();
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

/** Reserve an independent page per capture. Retries can acknowledge a save but cannot overwrite it. */
export function commitCapture(actor: string, id: string, raw: string) {
  if (!raw.trim()) throw new ValidationError("先写点什么吧");
  const title =
    excerpt(
      toPlainText(raw.split("\n").find((line) => line.trim()) || ""),
      28,
    ) || (raw.includes("![") ? "图片笔记" : "代码笔记");
  return db.transaction(
    (tx) => {
      const ids = openQuickDraft(actor, id);
      const row = tx.select().from(notes).where(eq(notes.id, id)).get()!;
      if (row.content === raw && row.title === title) return ids;
      if (row.content || row.title !== UNTITLED_NOTE)
        throw new ValidationError("这篇笔记已经改过，请复制内容到新的记录纸。");
      tx.update(notes)
        .set({
          title,
          content: raw,
          excerpt: excerpt(raw),
          wordCount: countWords(raw),
          updatedAt: new Date(),
        })
        .where(eq(notes.id, id))
        .run();
      return ids;
    },
    { behavior: "immediate" },
  );
}
