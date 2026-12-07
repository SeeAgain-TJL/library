import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Feather,
  Plus,
  Quote,
  Settings2,
} from "lucide-react";
import { startQuickNote } from "./_actions/notes";
import { requireUser } from "@/lib/auth/session";
import { listBooksForOwner } from "@/lib/dal";
import { Catalogue } from "@/components/book/Catalogue";
import { RecentWriting } from "@/components/capture/RecentWriting";
import "./reader-spaces.css";

export default async function Library() {
  const u = await requireUser();
  const books = await listBooksForOwner(u.id);
  const notes = books.reduce((total, book) => total + book.noteCount, 0);
  return (
    <div className="reader-space study-room">
      <header className="space-cover study-cover">
        <div className="space-imprint">
          <BookOpen size={16} aria-hidden="true" /> 私人藏书室
        </div>
        <h1>{u.name}的书房</h1>
        <div className="study-counts">
          <span>
            <b>{books.length}</b> 本藏书
          </span>
          <span>
            <b>{notes}</b> 篇笔记
          </span>
        </div>
        <div className="study-actions">
          <form id="quick-write" action={startQuickNote}>
            <button className="space-pill primary">
              <Feather size={16} />
              写笔记
            </button>
          </form>
          <Link className="space-pill" href="/library/new">
            <Plus size={16} />
            装订新书
          </Link>
          <Link className="space-pill" href="/library/clippings#clip-compose">
            <Quote size={15} />
            摘一句
          </Link>
        </div>
      </header>
      <div className="room-desk">
        <div className="study-layout">
          <Catalogue title="我的书架" books={books} ownerId={u.id} />
          <aside className="study-side">
            <RecentWriting viewer={u.id} />
            <nav className="study-profile" aria-label="个人资料">
              <Link href="/library/settings">
                <Settings2 size={16} />
                编辑个人资料
              </Link>
              <Link href={`/u/${u.username}`}>
                我的公开主页 <ArrowUpRight size={14} />
              </Link>
            </nav>
          </aside>
        </div>
        <footer className="space-credits">
          <a
            href="/art/fuji-blue-hour-credits.txt"
            aria-label="查看背景摄影署名"
            target="_blank"
            rel="noopener"
          >
            摄影署名 ↗
          </a>
        </footer>
      </div>
    </div>
  );
}
