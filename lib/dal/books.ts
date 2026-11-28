import "server-only";
import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { user } from "@/lib/db/schema/auth";
import {
  books,
  chapters,
  mediaAssets,
  notes,
  type BookRow,
  type CoverStyle,
  type NoteStatus,
  type Visibility,
} from "@/lib/db/schema/library";
import { getStorage } from "@/lib/storage";
import { createId } from "@/lib/utils/id";
import { slugify } from "@/lib/utils/slug";
import { mediaUrl } from "@/lib/media/url";
import { canReadBook, isOwner, type Viewer } from "./access";
import { NotFoundError, ValidationError } from "./errors";

export type BookInput = {
  title: string;
  description: string;
  color: string;
  coverStyle: CoverStyle;
  visibility?: Visibility;
  slug?: string;
  /** undefined = keep, null = remove, string = set (must be the actor's cover upload). */
  coverAssetId?: string | null;
};

export type BookSummary = {
  id: string;
  title: string;
  slug: string;
  description: string;
  color: string;
  coverStyle: CoverStyle;
  coverUrl: string | null;
  visibility: Visibility;
  createdAt: Date;
  updatedAt: Date;
  owner: { username: string; name: string; image: string | null };
  chapterCount: number;
  noteCount: number;
};

export type NoteListItem = {
  id: string;
  title: string;
  status: NoteStatus;
  excerpt: string;
  wordCount: number;
  position: number;
  publishedAt: Date | null;
  updatedAt: Date;
};

export type ChapterWithNotes = {
  id: string;
  title: string;
  position: number;
  notes: NoteListItem[];
};

export type BookDetail = {
  book: BookSummary;
  chapters: ChapterWithNotes[];
  isOwner: boolean;
};

const summaryColumns = {
  id: books.id,
  userId: books.userId,
  title: books.title,
  slug: books.slug,
  description: books.description,
  color: books.color,
  coverStyle: books.coverStyle,
  visibility: books.visibility,
  createdAt: books.createdAt,
  updatedAt: books.updatedAt,
  coverAssetId: mediaAssets.id,
  coverMime: mediaAssets.mimeType,
  ownerUsername: user.username,
  ownerName: user.name,
  ownerImage: user.image,
};

type SummaryRow = {
  id: string;
  userId: string;
  title: string;
  slug: string;
  description: string;
  color: string;
  coverStyle: CoverStyle;
  visibility: Visibility;
  createdAt: Date;
  updatedAt: Date;
  coverAssetId: string | null;
  coverMime: string | null;
  ownerUsername: string;
  ownerName: string;
  ownerImage: string | null;
};

function baseSummaryQuery() {
  return db
    .select(summaryColumns)
    .from(books)
    .innerJoin(user, eq(user.id, books.userId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, books.coverAssetId));
}

/** Counts chapters and notes per book. publishedOnly = what a non-owner can see. */
async function countsFor(bookIds: string[], publishedOnly: boolean) {
  const out = new Map<string, { chapterCount: number; noteCount: number }>();
  if (bookIds.length === 0) return out;
  for (const id of bookIds) out.set(id, { chapterCount: 0, noteCount: 0 });

  const ch = publishedOnly
    ? await db
        .select({
          bookId: notes.bookId,
          n: sql<number>`count(distinct ${notes.chapterId})`,
        })
        .from(notes)
        .where(
          and(inArray(notes.bookId, bookIds), eq(notes.status, "published")),
        )
        .groupBy(notes.bookId)
    : await db
        .select({ bookId: chapters.bookId, n: sql<number>`count(*)` })
        .from(chapters)
        .where(inArray(chapters.bookId, bookIds))
        .groupBy(chapters.bookId);
  for (const r of ch) out.get(r.bookId)!.chapterCount = Number(r.n);

  const nt = await db
    .select({ bookId: notes.bookId, n: sql<number>`count(*)` })
    .from(notes)
    .where(
      publishedOnly
        ? and(inArray(notes.bookId, bookIds), eq(notes.status, "published"))
        : inArray(notes.bookId, bookIds),
    )
    .groupBy(notes.bookId);
  for (const r of nt) out.get(r.bookId)!.noteCount = Number(r.n);
  return out;
}

function toSummary(
  r: SummaryRow,
  counts?: { chapterCount: number; noteCount: number },
): BookSummary {
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    description: r.description,
    color: r.color,
    coverStyle: r.coverStyle,
    coverUrl:
      r.coverAssetId && r.coverMime
        ? mediaUrl(r.coverAssetId, r.coverMime)
        : null,
    visibility: r.visibility,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    owner: {
      username: r.ownerUsername,
      name: r.ownerName,
      image: r.ownerImage,
    },
    chapterCount: counts?.chapterCount ?? 0,
    noteCount: counts?.noteCount ?? 0,
  };
}

async function summarize(
  rows: SummaryRow[],
  publishedOnly: boolean,
): Promise<BookSummary[]> {
  const counts = await countsFor(
    rows.map((r) => r.id),
    publishedOnly,
  );
  return rows.map((r) => toSummary(r, counts.get(r.id)));
}

// ---------------------------------------------------------------- reads

/** All of the actor's own books (private + public). */
export async function listBooksForOwner(
  actorId: string,
): Promise<BookSummary[]> {
  const rows = await baseSummaryQuery()
    .where(eq(books.userId, actorId))
    .orderBy(desc(books.updatedAt));
  return summarize(rows, false);
}

/** Public books across the site. Never includes private books. */
export async function listPublicBooks(
  limit = 48,
  offset = 0,
): Promise<BookSummary[]> {
  const rows = await baseSummaryQuery()
    .where(eq(books.visibility, "public"))
    .orderBy(desc(books.updatedAt), desc(books.id))
    .limit(limit)
    .offset(offset);
  return summarize(rows, true);
}

/** Public books by id (used by search). Private ids are silently dropped. */
export async function listPublicBooksByIds(
  ids: string[],
): Promise<BookSummary[]> {
  if (ids.length === 0) return [];
  const rows = await baseSummaryQuery()
    .where(and(inArray(books.id, ids), eq(books.visibility, "public")))
    .orderBy(desc(books.updatedAt));
  return summarize(rows, true);
}

/** A user's public shelf. Private books are excluded even when the owner is viewing. */
export async function listPublicBooksByOwner(
  ownerId: string,
): Promise<BookSummary[]> {
  const rows = await baseSummaryQuery()
    .where(and(eq(books.userId, ownerId), eq(books.visibility, "public")))
    .orderBy(desc(books.updatedAt));
  return summarize(rows, true);
}

/**
 * Book + table of contents as the viewer is allowed to see it, or null.
 * Lookup is (owner username, slug) — slugs are only unique per owner.
 * Non-owners only see published notes, and chapters without any are hidden.
 */
export async function getBookForViewer(
  viewer: Viewer,
  username: string,
  slug: string,
): Promise<BookDetail | null> {
  const [row] = await baseSummaryQuery()
    .where(and(eq(user.username, username.toLowerCase()), eq(books.slug, slug)))
    .limit(1);
  if (!row || !canReadBook(viewer, row)) return null;

  const owner = isOwner(viewer, row.userId);
  const chapterRows = await db
    .select({
      id: chapters.id,
      title: chapters.title,
      position: chapters.position,
    })
    .from(chapters)
    .where(eq(chapters.bookId, row.id))
    .orderBy(asc(chapters.position), asc(chapters.createdAt));

  const noteRows = await db
    .select({
      id: notes.id,
      chapterId: notes.chapterId,
      title: notes.title,
      status: notes.status,
      excerpt: notes.excerpt,
      wordCount: notes.wordCount,
      position: notes.position,
      publishedAt: notes.publishedAt,
      updatedAt: notes.updatedAt,
    })
    .from(notes)
    .where(
      owner
        ? eq(notes.bookId, row.id)
        : and(eq(notes.bookId, row.id), eq(notes.status, "published")),
    )
    .orderBy(asc(notes.position), asc(notes.createdAt));

  const byChapter = new Map<string, NoteListItem[]>();
  for (const n of noteRows) {
    const { chapterId, ...item } = n;
    const list = byChapter.get(chapterId) ?? [];
    list.push(item);
    byChapter.set(chapterId, list);
  }
  const chaptersOut = chapterRows
    .map((c) => ({ ...c, notes: byChapter.get(c.id) ?? [] }))
    .filter((c) => owner || c.notes.length > 0);

  const noteCount = chaptersOut.reduce((s, c) => s + c.notes.length, 0);
  return {
    book: toSummary(row, { chapterCount: chaptersOut.length, noteCount }),
    chapters: chaptersOut,
    isOwner: owner,
  };
}

/** The actor's book row, or NotFoundError (also when it belongs to someone else). */
export async function getOwnedBook(
  actorId: string,
  bookId: string,
): Promise<BookRow> {
  const [row] = await db
    .select()
    .from(books)
    .where(and(eq(books.id, bookId), eq(books.userId, actorId)))
    .limit(1);
  if (!row) throw new NotFoundError("书籍");
  return row;
}

/** Owner's management view: summary + every chapter and note (drafts included). */
export async function getOwnedBookDetail(
  actorId: string,
  bookId: string,
): Promise<BookDetail> {
  const row = await getOwnedBook(actorId, bookId);
  const [owner] = await db
    .select({ username: user.username })
    .from(user)
    .where(eq(user.id, actorId))
    .limit(1);
  const detail = await getBookForViewer(
    { id: actorId },
    owner.username,
    row.slug,
  );
  if (!detail) throw new NotFoundError("书籍");
  return detail;
}

// ---------------------------------------------------------------- writes

async function ensureUniqueSlug(
  ownerId: string,
  wanted: string,
  excludeBookId?: string,
): Promise<string> {
  const taken = async (slug: string) => {
    const cond = excludeBookId
      ? and(
          eq(books.userId, ownerId),
          eq(books.slug, slug),
          ne(books.id, excludeBookId),
        )
      : and(eq(books.userId, ownerId), eq(books.slug, slug));
    const [hit] = await db
      .select({ id: books.id })
      .from(books)
      .where(cond)
      .limit(1);
    return !!hit;
  };
  if (!(await taken(wanted))) return wanted;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${wanted}-${i}`;
    if (!(await taken(candidate))) return candidate;
  }
  return `${wanted}-${createId(6).toLowerCase()}`;
}

/** Cover assets must be the actor's own "cover" uploads. */
async function assertOwnCoverAsset(
  actorId: string,
  assetId: string,
  bookId?: string,
): Promise<void> {
  const [asset] = await db
    .select({ id: mediaAssets.id, bookId: mediaAssets.bookId })
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.id, assetId),
        eq(mediaAssets.userId, actorId),
        eq(mediaAssets.kind, "cover"),
      ),
    )
    .limit(1);
  if (!asset || (asset.bookId && asset.bookId !== bookId))
    throw new ValidationError("封面图片无效", "coverAssetId");
}

export async function createBook(
  actorId: string,
  input: BookInput,
): Promise<BookRow> {
  const slug = await ensureUniqueSlug(
    actorId,
    input.slug || slugify(input.title),
  );
  if (input.coverAssetId)
    await assertOwnCoverAsset(actorId, input.coverAssetId);
  const now = new Date();
  const id = createId();
  const [row] = await db
    .insert(books)
    .values({
      id,
      userId: actorId,
      title: input.title,
      slug,
      description: input.description,
      color: input.color,
      coverStyle: input.coverStyle,
      coverAssetId: input.coverAssetId ?? null,
      visibility: input.visibility ?? "private", // new books are private by default
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  if (input.coverAssetId) {
    await db
      .update(mediaAssets)
      .set({ bookId: id })
      .where(eq(mediaAssets.id, input.coverAssetId));
  }
  return row;
}

export async function updateBook(
  actorId: string,
  bookId: string,
  input: BookInput,
): Promise<BookRow> {
  const current = await getOwnedBook(actorId, bookId);
  // Slugs only change when explicitly edited, so shared links keep working.
  const slug =
    input.slug && input.slug !== current.slug
      ? await ensureUniqueSlug(actorId, input.slug, bookId)
      : current.slug;

  let coverAssetId = current.coverAssetId;
  if (
    input.coverAssetId !== undefined &&
    input.coverAssetId !== current.coverAssetId
  ) {
    if (input.coverAssetId)
      await assertOwnCoverAsset(actorId, input.coverAssetId, bookId);
    coverAssetId = input.coverAssetId;
  }

  const [row] = await db
    .update(books)
    .set({
      title: input.title,
      slug,
      description: input.description,
      color: input.color,
      coverStyle: input.coverStyle,
      coverAssetId,
      visibility: input.visibility ?? current.visibility,
      updatedAt: new Date(),
    })
    .where(and(eq(books.id, bookId), eq(books.userId, actorId)))
    .returning();

  if (coverAssetId && coverAssetId !== current.coverAssetId) {
    await db
      .update(mediaAssets)
      .set({ bookId })
      .where(eq(mediaAssets.id, coverAssetId));
  }
  if (current.coverAssetId && current.coverAssetId !== coverAssetId) {
    await deleteMediaAssets(actorId, [current.coverAssetId]);
  }
  return row;
}

export async function setBookVisibility(
  actorId: string,
  bookId: string,
  visibility: Visibility,
): Promise<void> {
  await getOwnedBook(actorId, bookId);
  await db
    .update(books)
    .set({ visibility, updatedAt: new Date() })
    .where(and(eq(books.id, bookId), eq(books.userId, actorId)));
}

/** Deletes the book, its chapters/notes (FK cascade) and every stored file that belonged to it. */
export async function deleteBook(
  actorId: string,
  bookId: string,
): Promise<void> {
  const book = await getOwnedBook(actorId, bookId);
  const media = await db
    .select({ id: mediaAssets.id, key: mediaAssets.storageKey })
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.userId, actorId),
        book.coverAssetId
          ? or(
              eq(mediaAssets.bookId, bookId),
              eq(mediaAssets.id, book.coverAssetId),
            )
          : eq(mediaAssets.bookId, bookId),
      ),
    );
  await db
    .delete(books)
    .where(and(eq(books.id, bookId), eq(books.userId, actorId)));
  if (media.length) {
    await db.delete(mediaAssets).where(
      inArray(
        mediaAssets.id,
        media.map((m) => m.id),
      ),
    );
    const storage = getStorage();
    await Promise.all(
      media.map((m) => storage.delete(m.key).catch(() => undefined)),
    );
  }
}

async function deleteMediaAssets(
  actorId: string,
  ids: string[],
): Promise<void> {
  const rows = await db
    .select({ id: mediaAssets.id, key: mediaAssets.storageKey })
    .from(mediaAssets)
    .where(and(inArray(mediaAssets.id, ids), eq(mediaAssets.userId, actorId)));
  if (!rows.length) return;
  await db.delete(mediaAssets).where(
    inArray(
      mediaAssets.id,
      rows.map((r) => r.id),
    ),
  );
  const storage = getStorage();
  await Promise.all(
    rows.map((r) => storage.delete(r.key).catch(() => undefined)),
  );
}

/** Bump updatedAt for public "recently updated" ordering. */
export async function touchBook(bookId: string): Promise<void> {
  await db
    .update(books)
    .set({ updatedAt: new Date() })
    .where(eq(books.id, bookId));
}
