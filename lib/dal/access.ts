/**
 * Pure authorization policy. Every read path in the DAL goes through these,
 * so the rules live in one place and are unit-tested directly.
 */
import type { NoteStatus, Visibility } from "@/lib/db/schema/library";

export type Viewer = { id: string } | null;

export function isOwner(viewer: Viewer, ownerId: string): boolean {
  return !!viewer && viewer.id === ownerId;
}

export function canReadBook(
  viewer: Viewer,
  book: { userId: string; visibility: Visibility },
): boolean {
  return book.visibility === "public" || isOwner(viewer, book.userId);
}

export function canReadNote(
  viewer: Viewer,
  book: { userId: string; visibility: Visibility },
  note: { status: NoteStatus },
): boolean {
  if (isOwner(viewer, book.userId)) return true;
  return book.visibility === "public" && note.status === "published";
}
