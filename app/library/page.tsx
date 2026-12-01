import Link from "next/link";
import { startQuickNote } from "./_actions/notes";
import { requireUser } from "@/lib/auth/session";
import { listBooksForOwner } from "@/lib/dal";
import { Catalogue } from "@/components/book/Catalogue";
import { RecentWriting } from "@/components/capture/RecentWriting";
export default async function Library() {
  const u = await requireUser(),
    books = await listBooksForOwner(u.id);
  return (
    <>
      <div className="sectionhead">
        <div>
          <h1>{u.name}的书房</h1>
        </div>
        <div className="desk-shortcuts">
          <form id="quick-write" action={startQuickNote}>
            <button className="btn">写笔记</button>
          </form>
          <Link className="clipping-back" href="/library/clippings">
            摘一句
          </Link>
          <Link className="clipping-back" href="/library/new">
            ＋ 装订新书
          </Link>
        </div>
      </div>
      <div className="tools">
        <Link href="/library/settings">编辑个人资料</Link>
        <Link href={`/u/${u.username}`}>我的公开主页 ↗</Link>
      </div>
      <RecentWriting viewer={u.id} />
      <Catalogue title="我的书架" books={books} ownerId={u.id} />
    </>
  );
}
