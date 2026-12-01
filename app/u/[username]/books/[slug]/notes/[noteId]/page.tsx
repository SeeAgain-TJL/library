import {NotePager} from "@/components/book/NotePager";
import StudyPlate from "@/components/book/StudyPlate";
import {plateFor} from "@/components/book/plates";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getNoteForViewer } from "@/lib/dal";
import { bookPath, editNotePath } from "@/lib/routes";
import { renderMarkdown } from "@/lib/markdown";
import Progress from "@/components/editor/Progress";
export default async function Reading({
  params,
}: PageProps<"/u/[username]/books/[slug]/notes/[noteId]">) {
  const { username, slug, noteId } = await params,
    viewer = await getCurrentUser(),
    d = await getNoteForViewer(viewer, username, slug, noteId);
  if (!d) notFound();
  const { body, headings } = renderMarkdown(d.note.content),
    base = bookPath(username, slug);
  return (
    <article className="reading" key={noteId}>
      <Progress />
      <Link className="back" href={base}>
        ← 《{d.book.title}》目录
      </Link>
      <p className="eyebrow">
        CHAPTER {d.chapter.index + 1} ／ {d.chapter.title}
      </p>
      <h1>{d.note.title}</h1>
      <p>
        {d.book.owner.name}　·　{d.note.wordCount} 字　
        {d.note.status === "draft" ? "草稿" : ""} {viewer?.id === d.note.userId && <Link className="expand-note" href={editNotePath(d.note.bookId,noteId)}>编辑这篇 ↗</Link>}
      </p>
      {headings.length > 0 && (
        <details className="fold">
          <summary>本文目录 · {headings.length}</summary>
          <ol>
            {headings.map((h) => (
              <li key={h.id}>
                <a href={`#${h.id}`}>{h.title}</a>
              </li>
            ))}
          </ol>
        </details>
      )}
      {username === "library_press" && noteId === `atlas-note-${slug}` && <StudyPlate plate={plateFor(d.book)}/>}
      <div className="prose">{body}</div>
      <NotePager key={noteId} base={base} prev={d.prev} next={d.next}/>
    </article>
  );
}

