import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getNoteForEdit } from "@/lib/dal";
import { or404 } from "@/lib/dal/page";
import NoteEditor from "@/components/editor/NoteEditor";
export default async function EditNote({
  params,
}: PageProps<"/library/books/[id]/notes/[noteId]/edit">) {
  const { id, noteId } = await params,
    u = await requireUser(),
    d = await or404(getNoteForEdit(u.id, noteId));
  if (d.book.id !== id) notFound();
  return (
    <div className="desk note-writing-page">
      <NoteEditor data={d} key={d.note.id} />
    </div>
  );
}
