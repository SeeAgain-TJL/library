import Link from "next/link";
import { ArrowUpRight, Feather, Plus, Quote } from "lucide-react";
import { startQuickNote } from "./_actions/notes";
import { requireUser } from "@/lib/auth/session";
import { listBooksForOwner } from "@/lib/dal";
import { Catalogue } from "@/components/book/Catalogue";
import { findLatestClipping } from "@/lib/dal/clippings";
import { RecentWriting } from "@/components/capture/RecentWriting";

export default async function Library() {
  const u = await requireUser();
  const [books, clip] = await Promise.all([
    listBooksForOwner(u.id),
    findLatestClipping(u.id),
  ]);
  const notes = books.reduce((sum, book) => sum + book.noteCount, 0);
  return (
    <div className="reader-space study-room">
      <header className="space-cover study-cover">
        <div className="folio-width study-intro">
          <div>
            <h1>{u.name}的书房</h1>
            <div className="study-meta">
              {books.length} 本藏书 <i /> {notes} 篇笔记{" "}
              <Link href={`/u/${u.username}`} aria-label="我的公开主页">
                公开主页 <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
          <div className="study-actions">
            <form id="quick-write" action={startQuickNote}>
              <button className="folio-btn light">
                <Feather size={17} />
                写笔记
              </button>
            </form>
            <Link
              className="folio-btn glass"
              href="/library/new"
              aria-label="装订新书"
            >
              <Plus size={18} />
              新建书籍
            </Link>
          </div>
        </div>
      </header>
      <div
        className="folio-width study-layout"
        data-sidebar={notes > 0 || Boolean(clip)}
      >
        <Catalogue title="藏书" books={books} ownerId={u.id} />
        {(notes > 0 || clip) && (
          <aside className="study-side">
            {notes > 0 && <RecentWriting viewer={u.id} />}
            <section className="study-quote">
              <Link href="/library/clippings#clip-compose" aria-label="摘一句">
                <Quote size={17} />
                摘一句 <Plus size={16} />
              </Link>
              {clip && (
                <Link
                  className="quote-preview"
                  href={`/library/clippings?entry=${clip.id}`}
                >
                  <blockquote>{clip.body}</blockquote>
                  {clip.source && <cite>— {clip.source}</cite>}
                </Link>
              )}
            </section>
          </aside>
        )}
      </div>
      <div className="folio-width folio-end">
        <a
          href="/art/lake-at-dawn-credits.txt"
          aria-label="查看背景摄影署名"
          target="_blank"
          rel="noopener"
        >
          摄影署名
        </a>
        <a href="/art/landscapes/CREDITS.txt" target="_blank" rel="noopener">
          封面来源
        </a>
      </div>
    </div>
  );
}
