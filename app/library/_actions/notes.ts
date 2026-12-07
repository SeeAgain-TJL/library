"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { openQuickDraft } from "@/lib/dal/quick-draft";
import { editNotePath } from "@/lib/routes";
import { asActor } from "@/lib/actions/actor";
import { noteSaveSchema, noteStatusSchema, idSchema } from "@/lib/validation";
import {
  startFirstDraft,
  createNote,
  deleteNote,
  saveNote,
  setNoteStatus,
} from "@/lib/dal";
export async function addFirstNote(bookId: string) {
  return asActor(async (actor) =>
    startFirstDraft(actor, idSchema.parse(bookId)),
  );
}
export async function addNote(ch: string) {
  return asActor(async (a) => (await createNote(a, idSchema.parse(ch))).id);
}
export async function writeNote(id: string, data: unknown) {
  return asActor((a) =>
    saveNote(a, idSchema.parse(id), noteSaveSchema.parse(data)),
  );
}
export async function publishNote(id: string, status: string) {
  return asActor((a) =>
    setNoteStatus(a, idSchema.parse(id), noteStatusSchema.parse(status)),
  );
}
export async function removeNote(id: string) {
  return asActor((a) => deleteNote(a, idSchema.parse(id)));
}

export async function startQuickNote() {
  const user = await requireUser("/library#quick-write");
  const draft = openQuickDraft(user.id);
  redirect(editNotePath(draft.bookId, draft.noteId));
}
