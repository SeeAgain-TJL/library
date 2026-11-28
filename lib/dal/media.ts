import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  books,
  mediaAssets,
  notes,
  type MediaAssetRow,
  type MediaKind,
} from "@/lib/db/schema/library";
import { createId } from "@/lib/utils/id";
import { isOwner, type Viewer } from "./access";
import { getOwnedBook } from "./books";
import { getOwnedNote } from "./notes";

export type NewMedia = {
  kind: MediaKind;
  storageKey: string;
  mimeType: string;
  size: number;
  originalName: string;
  bookId?: string | null;
  noteId?: string | null;
};

/** Validates that any linked book/note belongs to the actor before recording the asset. */
export async function resolveMediaLinks(
  actorId: string,
  kind: MediaKind,
  links: { bookId?: string | null; noteId?: string | null },
): Promise<{ bookId: string | null; noteId: string | null }> {
  if (kind === "avatar") return { bookId: null, noteId: null };
  if (links.noteId) {
    const note = await getOwnedNote(actorId, links.noteId);
    return { bookId: note.bookId, noteId: note.id };
  }
  if (links.bookId) {
    const book = await getOwnedBook(actorId, links.bookId);
    return { bookId: book.id, noteId: null };
  }
  return { bookId: null, noteId: null };
}

export async function recordMediaAsset(
  actorId: string,
  input: NewMedia,
): Promise<MediaAssetRow> {
  const [row] = await db
    .insert(mediaAssets)
    .values({
      id: createId(20),
      userId: actorId,
      kind: input.kind,
      storageKey: input.storageKey,
      mimeType: input.mimeType,
      size: input.size,
      originalName: input.originalName.slice(0, 200),
      bookId: input.bookId ?? null,
      noteId: input.noteId ?? null,
      createdAt: new Date(),
    })
    .returning();
  return row;
}

/**
 * Access policy for a stored file:
 * - avatars are public (profiles are public);
 * - the uploader can always read their own files;
 * - covers follow their book's visibility;
 * - content media requires a public book AND a published note.
 * Unlinked uploads are owner-only.
 */
export async function getMediaForViewer(
  viewer: Viewer,
  assetId: string,
): Promise<{ asset: MediaAssetRow; isPublic: boolean } | null> {
  const [row] = await db
    .select({
      asset: mediaAssets,
      bookVisibility: books.visibility,
      selectedCover: books.coverAssetId,
      noteStatus: notes.status,
    })
    .from(mediaAssets)
    .leftJoin(books, eq(books.id, mediaAssets.bookId))
    .leftJoin(notes, eq(notes.id, mediaAssets.noteId))
    .where(eq(mediaAssets.id, assetId))
    .limit(1);
  if (!row) return null;

  const { asset, bookVisibility, noteStatus } = row;
  let isPublic = false;
  if (asset.kind === "avatar") isPublic = true;
  else if (asset.kind === "cover")
    isPublic = bookVisibility === "public" && row.selectedCover === asset.id;
  else isPublic = bookVisibility === "public" && noteStatus === "published";

  if (isPublic || isOwner(viewer, asset.userId)) return { asset, isPublic };
  return null;
}

/** Remove the actor's previous avatar records (files are deleted by the caller via storage). */
export async function listOtherAvatars(
  actorId: string,
  keepId: string,
): Promise<MediaAssetRow[]> {
  const rows = await db
    .select()
    .from(mediaAssets)
    .where(
      and(eq(mediaAssets.userId, actorId), eq(mediaAssets.kind, "avatar")),
    );
  return rows.filter((r) => r.id !== keepId);
}

export async function deleteMediaRecord(
  actorId: string,
  assetId: string,
): Promise<void> {
  await db
    .delete(mediaAssets)
    .where(and(eq(mediaAssets.id, assetId), eq(mediaAssets.userId, actorId)));
}
