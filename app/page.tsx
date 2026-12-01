import Link from "next/link";
import { ArrowUpRight, BookPlus, LibraryBig, Quote, X } from "lucide-react";
import {
  listPublicBooks,
  listRecentPublicNotes,
  searchPublic,
} from "@/lib/dal";
import { bookPath } from "@/lib/routes";
import { ArchiveWall } from "@/components/book/wall/ArchiveWall";
import { shelfEntries } from "@/lib/dal/shelf";
import Gallery from "@/components/book/Gallery";
import { Catalogue } from "@/components/book/Catalogue";

import { Capture } from "@/components/capture/Capture";
import { RecentWriting } from "@/components/capture/RecentWriting";
import { getCurrentUser } from "@/lib/auth/session";
export default async function Home({ searchParams }: PageProps<"/">) {
  const p = await searchParams;
  const q = typeof p.q === "string" ? p.q.trim().slice(0, 100) : "";
  const page =
    typeof p.p === "string" && /^\d{1,6}$/.test(p.p)
      ? Math.max(1, Number(p.p))
      : 1;
  const size = 24;
  const [books, recent, hits, user] = await Promise.all([
    q ? [] : listPublicBooks(size + 1, (page - 1) * size),
    q ? [] : listRecentPublicNotes(12),
    q ? searchPublic(q) : null,
    getCurrentUser(),
  ]);
  const pageBooks = books.slice(0, size);
  return (
    <div className="journal-home shell">
      {!q && page === 1 && (
        <>
          <div className="studio-desk">
            <Gallery />
            <Capture
              key={user?.id ?? "guest"}
              viewer={user?.id ?? null}
              inline
            />
          </div>
          <div className="desk-routes">
            <Link href="/library">
              <LibraryBig size={18} />
              我的笔记
              <ArrowUpRight size={15} />
            </Link>
            <Link href="/library/clippings">
              <Quote size={19} />
              摘抄本
              <ArrowUpRight size={15} />
            </Link>
            <Link href="/library/new">
              <BookPlus size={19} />
              装订新书
              <ArrowUpRight size={15} />
            </Link>
          </div>
          {user && <RecentWriting viewer={user.id} />}
        </>
      )}
      <section id="catalogue" aria-label="公共馆藏">
        {q && (
          <p className="results-summary">
            “{q}” · {hits?.books.length} 本书，{hits?.notes.length} 篇笔记{" "}
            <Link href="/#catalogue">
              <X size={14} />
              清除搜索
            </Link>
          </p>
        )}
        {hits ? (
          <Catalogue title="馆藏检索" books={hits.books} />
        ) : (
          <ArchiveWall
            key={page}
            books={pageBooks}
            notes={recent}
            entries={shelfEntries(pageBooks.map((b) => b.id))}
            offset={(page - 1) * size}
          />
        )}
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
      {hits && hits.notes.length > 0 && (
        <section className="journal-notes" id="notes">
          <header className="shelf-heading">
            <h2>匹配的笔记</h2>
          </header>
          <div className="note-index">
            {hits.notes.map((n) => (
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
