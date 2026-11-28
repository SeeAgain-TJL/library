import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getBookForViewer } from "@/lib/dal";
import { bookPath, editPath } from "@/lib/routes";
import { Cover } from "@/components/book/Cover";
export default async function Volume({
  params,
}: PageProps<"/u/[username]/books/[slug]">) {
  const { username, slug } = await params,
    d = await getBookForViewer(await getCurrentUser(), username, slug);
  if (!d) notFound();
  const { book, chapters } = d;
  const firstNote = chapters.find((chapter) => chapter.notes.length)?.notes[0];
  return (
    <div className="shell workspace">
      <Link className="back" href={d.isOwner ? "/library" : "/#catalogue"}>
        {d.isOwner ? "← 返回我的书房" : "← 返回公共馆藏"}
      </Link>
      <div className="volume-intro">
        <Cover book={book} />
        <div>
          <h1>{book.title}</h1>
          <p>{book.description}</p>
          <Link className="under" href={`/u/${username}`}>
            {book.owner.name}
          </Link>
          <p>
            {book.chapterCount} 章 · {book.noteCount} 篇　
            {book.visibility === "private" ? "仅自己可见" : "公开藏书"}
          </p>
          {firstNote && (
            <Link
              className="read-start"
              href={`${bookPath(username, slug)}/notes/${firstNote.id}`}
            >
              开始阅读 →
            </Link>
          )}
          {d.isOwner && (
            <Link className="under" href={editPath(book.id)}>
              管理此书 ↗
            </Link>
          )}
        </div>
        <div className="opening-cover" aria-hidden="true">
          <Cover book={book} />
        </div>
      </div>
      <h2>章节目录</h2>
      {!chapters.length && <p className="empty">暂无可阅读的章节。</p>}
      {chapters.map((c) => (
        <section className="chapter" key={c.id}>
          <h3>{c.title}</h3>
          {c.notes.map((n) => (
            <Link
              className="line"
              key={n.id}
              href={`${bookPath(username, slug)}/notes/${n.id}`}
            >
              <span>
                {n.title}
                {n.status === "draft" ? " · 草稿" : ""}
              </span>
              <small>{n.wordCount} 字 →</small>
            </Link>
          ))}
        </section>
      ))}
    </div>
  );
}
