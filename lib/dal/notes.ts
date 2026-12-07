import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { user } from "@/lib/db/schema/auth";
import {
  books,
  chapters,
  notes,
  type CoverStyle,
  type NoteRow,
  type NoteStatus,
} from "@/lib/db/schema/library";
import { createId } from "@/lib/utils/id";
import { countWords, excerpt } from "@/lib/utils/text";
import { canReadNote, type Viewer } from "./access";
import {
  getBookForViewer,
  touchBook,
  type BookDetail,
  type NoteListItem,
} from "./books";
import { getOwnedChapter } from "./chapters";
import { NotFoundError, ValidationError } from "./errors";

export const UNTITLED_NOTE = "无题笔记";

/** Note owned by the actor (notes carry a denormalised user_id), or NotFoundError. */
export async function getOwnedNote(
  actorId: string,
  noteId: string,
): Promise<NoteRow> {
  const [row] = await db
    .select()
    .from(notes)
    .where(and(eq(notes.id, noteId), eq(notes.userId, actorId)))
    .limit(1);
  if (!row) throw new NotFoundError("笔记");
  return row;
}

/** Create the initial chapter and draft together. A stale tab must not add a second chapter. */
export function startFirstDraft(actor: string, bookId: string) {
  return db.transaction(
    (tx) => {
      const owned = tx
        .select({ id: books.id })
        .from(books)
        .where(and(eq(books.id, bookId), eq(books.userId, actor)))
        .get();
      if (!owned) throw new NotFoundError("书籍");
      if (
        tx
          .select({ id: chapters.id })
          .from(chapters)
          .where(eq(chapters.bookId, bookId))
          .get()
      )
        throw new ValidationError("这本书已有章节，请刷新后在章节里写笔记。");
      const chapterId = createId(),
        id = createId();
      tx.insert(chapters)
        .values({ id: chapterId, bookId, title: "正文" })
        .run();
      tx.insert(notes)
        .values({ id, userId: actor, bookId, chapterId, title: UNTITLED_NOTE })
        .run();
      return id;
    },
    { behavior: "immediate" },
  );
}

async function nextNotePosition(chapterId: string): Promise<number> {
  const [{ maxPos }] = await db
    .select({ maxPos: sql<number | null>`max(${notes.position})` })
    .from(notes)
    .where(eq(notes.chapterId, chapterId));
  return (maxPos ?? -1) + 1;
}

export async function createNote(
  actorId: string,
  chapterId: string,
  title = UNTITLED_NOTE,
): Promise<NoteRow> {
  const ch = await getOwnedChapter(actorId, chapterId);
  const now = new Date();
  const [row] = await db
    .insert(notes)
    .values({
      id: createId(),
      userId: actorId,
      bookId: ch.bookId,
      chapterId: ch.id,
      title,
      content: "",
      status: "draft",
      position: await nextNotePosition(ch.id),
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return row;
}

export type NoteForEdit = {
  note: NoteRow;
  book: {
    id: string;
    title: string;
    slug: string;
    color: string;
    visibility: "private" | "public";
  };
  ownerUsername: string;
  chapters: { id: string; title: string }[];
};

export async function getNoteForEdit(
  actorId: string,
  noteId: string,
): Promise<NoteForEdit> {
  const note = await getOwnedNote(actorId, noteId);
  const [book] = await db
    .select({
      id: books.id,
      title: books.title,
      slug: books.slug,
      color: books.color,
      visibility: books.visibility,
      ownerUsername: user.username,
    })
    .from(books)
    .innerJoin(user, eq(user.id, books.userId))
    .where(and(eq(books.id, note.bookId), eq(books.userId, actorId)))
    .limit(1);
  if (!book) throw new NotFoundError("笔记");
  const chapterList = await db
    .select({ id: chapters.id, title: chapters.title })
    .from(chapters)
    .where(eq(chapters.bookId, note.bookId))
    .orderBy(asc(chapters.position), asc(chapters.createdAt));
  const { ownerUsername, ...bookInfo } = book;
  return { note, book: bookInfo, ownerUsername, chapters: chapterList };
}

/** Autosave target. Returns the new updatedAt so the editor can show "saved at". */
export async function saveNote(
  actorId: string,
  noteId: string,
  input: { title: string; content: string },
): Promise<{ updatedAt: Date; wordCount: number }> {
  const note = await getOwnedNote(actorId, noteId);
  const updatedAt = new Date();
  const wordCount = countWords(input.content);
  await db
    .update(notes)
    .set({
      title: input.title.trim() || UNTITLED_NOTE,
      content: input.content,
      excerpt: excerpt(input.content),
      wordCount,
      updatedAt,
    })
    .where(and(eq(notes.id, note.id), eq(notes.userId, actorId)));
  // Draft edits don't bump the public "recently updated" order.
  if (note.status === "published") await touchBook(note.bookId);
  return { updatedAt, wordCount };
}

export async function setNoteStatus(
  actorId: string,
  noteId: string,
  status: NoteStatus,
): Promise<void> {
  const note = await getOwnedNote(actorId, noteId);
  await db
    .update(notes)
    .set({
      status,
      publishedAt:
        status === "published"
          ? (note.publishedAt ?? new Date())
          : note.publishedAt,
      updatedAt: new Date(),
    })
    .where(and(eq(notes.id, note.id), eq(notes.userId, actorId)));
  await touchBook(note.bookId);
}

/** Move to another chapter of the SAME book (appended at the end). */
export async function moveNoteToChapter(
  actorId: string,
  noteId: string,
  chapterId: string,
): Promise<void> {
  const note = await getOwnedNote(actorId, noteId);
  if (note.chapterId === chapterId) return;
  const target = await getOwnedChapter(actorId, chapterId);
  if (target.bookId !== note.bookId)
    throw new ValidationError("只能移动到同一本书的章节", "chapterId");
  await db
    .update(notes)
    .set({
      chapterId: target.id,
      position: await nextNotePosition(target.id),
      updatedAt: new Date(),
    })
    .where(eq(notes.id, note.id));
}

export async function moveNote(
  actorId: string,
  noteId: string,
  direction: "up" | "down",
): Promise<void> {
  const note = await getOwnedNote(actorId, noteId);
  const siblings = await db
    .select({ id: notes.id })
    .from(notes)
    .where(eq(notes.chapterId, note.chapterId))
    .orderBy(asc(notes.position), asc(notes.createdAt));
  const ids = siblings.map((s) => s.id);
  const i = ids.indexOf(note.id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  for (let k = 0; k < ids.length; k++) {
    await db.update(notes).set({ position: k }).where(eq(notes.id, ids[k]));
  }
}

export async function deleteNote(
  actorId: string,
  noteId: string,
): Promise<{ bookId: string }> {
  const note = await getOwnedNote(actorId, noteId);
  await db
    .delete(notes)
    .where(and(eq(notes.id, note.id), eq(notes.userId, actorId)));
  await touchBook(note.bookId);
  return { bookId: note.bookId };
}

export type NoteReading = BookDetail & {
  note: NoteRow;
  chapter: { id: string; title: string; index: number };
  prev: NoteListItem | null;
  next: NoteListItem | null;
};

/**
 * A note as a reader sees it. Builds on getBookForViewer (already filtered for
 * the viewer), then re-checks the note itself — drafts are never readable by others.
 */
export async function getNoteForViewer(
  viewer: Viewer,
  username: string,
  slug: string,
  noteId: string,
): Promise<NoteReading | null> {
  const detail = await getBookForViewer(viewer, username, slug);
  if (!detail) return null;

  const [row] = await db
    .select()
    .from(notes)
    .where(and(eq(notes.id, noteId), eq(notes.bookId, detail.book.id)))
    .limit(1);
  if (!row) return null;

  const [bookRow] = await db
    .select({ userId: books.userId, visibility: books.visibility })
    .from(books)
    .where(eq(books.id, detail.book.id))
    .limit(1);
  if (!bookRow || !canReadNote(viewer, bookRow, row)) return null;

  const flat = detail.chapters.flatMap((c) => c.notes);
  const idx = flat.findIndex((n) => n.id === row.id);
  const chapterIndex = detail.chapters.findIndex((c) => c.id === row.chapterId);
  const chapter = detail.chapters[chapterIndex];
  if (idx < 0 || !chapter) return null;

  return {
    ...detail,
    note: row,
    chapter: { id: chapter.id, title: chapter.title, index: chapterIndex },
    prev: idx > 0 ? flat[idx - 1] : null,
    next: idx < flat.length - 1 ? flat[idx + 1] : null,
  };
}

export type RecentNote = {
  id: string;
  title: string;
  excerpt: string;
  publishedAt: Date | null;
  bookTitle: string;
  bookSlug: string;
  bookColor: string;
  coverStyle: CoverStyle;
  authorUsername: string;
  authorName: string;
};

/** Latest published notes from PUBLIC books only. */
export async function listRecentPublicNotes(limit = 8): Promise<RecentNote[]> {
  return db
    .select({
      id: notes.id,
      title: notes.title,
      excerpt: notes.excerpt,
      publishedAt: notes.publishedAt,
      bookTitle: books.title,
      bookSlug: books.slug,
      bookColor: books.color,
      coverStyle: books.coverStyle,
      authorUsername: user.username,
      authorName: user.name,
    })
    .from(notes)
    .innerJoin(books, eq(books.id, notes.bookId))
    .innerJoin(user, eq(user.id, books.userId))
    .where(and(eq(notes.status, "published"), eq(books.visibility, "public")))
    .orderBy(desc(notes.publishedAt))
    .limit(limit);
}
