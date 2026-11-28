import Link from "next/link";
import { ArrowUpRight, BookmarkPlus, PenLine, Search, X } from "lucide-react";
import { startQuickNote } from "@/app/library/_actions/notes";
import {
  listPublicBooks,
  listRecentPublicNotes,
  searchPublic,
} from "@/lib/dal";
import { bookPath } from "@/lib/routes";
import { RandomNote } from "@/components/book/RandomNote";
import Gallery from "@/components/book/Gallery";
import { Catalogue } from "@/components/book/Catalogue";

export default async function Home({ searchParams }: PageProps<"/">) {
  const p = await searchParams;
  const q = typeof p.q === "string" ? p.q.trim().slice(0, 100) : "";
  const page =
    typeof p.p === "string" && /^\d{1,6}$/.test(p.p)
      ? Math.max(1, Number(p.p))
      : 1;
  const size = 24;
  const [books, recent, hits] = await Promise.all([
    q ? [] : listPublicBooks(size + 1, (page - 1) * size),
    q ? [] : listRecentPublicNotes(6),
    q ? searchPublic(q) : null,
  ]);
  const notes = hits?.notes ?? recent;
  return (
    <div className="journal-home shell">
      {!q && page === 1 && <Gallery />}
      <section id="catalogue" aria-label="公共馆藏">
        <div className="desk-tools">
          <div className="writing-actions">
            <form action={startQuickNote}>
              <button className="desk-primary">
                <PenLine size={16} aria-hidden="true" />
                写笔记
              </button>
            </form>
            <Link href="/library/clippings" className="desk-secondary">
              <BookmarkPlus size={16} aria-hidden="true" />
              摘一句
            </Link>
          </div>
          <form className="journal-search" action="/#catalogue" role="search">
            <input
              key={q}
              type="search"
              name="q"
              defaultValue={q}
              aria-label="搜索书籍与笔记"
              maxLength={100}
              placeholder="搜索书籍与笔记"
            />
            <button aria-label="搜索">
              <Search size={18} />
            </button>
          </form>
        </div>
        {q && (
          <p className="results-summary">
            “{q}” · {hits?.books.length} 本书，{notes.length} 篇笔记{" "}
            <Link href="/#catalogue">
              <X size={14} />
              清除搜索
            </Link>
          </p>
        )}
        <Catalogue
          title={q ? "馆藏检索" : "公共馆藏"}
          books={hits?.books ?? books.slice(0, size)}
        />
        {!q && (page > 1 || books.length > size) && (
          <nav className="tools" aria-label="馆藏分页">
            {page > 1 && <Link href={`/?p=${page - 1}#catalogue`}>上一页</Link>}{" "}
            第 {page} 页{" "}
            {books.length > size && (
              <Link href={`/?p=${page + 1}#catalogue`}>下一页</Link>
            )}
          </nav>
        )}
      </section>
      {notes.length > 0 && (
        <section className="journal-notes" id="notes">
          <header className="shelf-heading">
            <h2>{q ? "匹配的笔记" : "最近的笔记"}</h2>
            {!q && (
              <RandomNote
                paths={notes.map(
                  (n) =>
                    `${bookPath(n.authorUsername, n.bookSlug)}/notes/${n.id}`,
                )}
              />
            )}
          </header>
          <div className="note-index">
            {notes.map((n) => (
              <Link
                key={n.id}
                href={`${bookPath(n.authorUsername, n.bookSlug)}/notes/${n.id}`}
              >
                <div>
                  <small>{n.bookTitle}</small>
                  <h3>{n.title}</h3>
                  {"snippet" in n && <p>{n.snippet}</p>}
                </div>
                <ArrowUpRight size={17} />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
