import { ArrowLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { getOwnedBookDetail } from "@/lib/dal";
import { or404 } from "@/lib/dal/page";
import { bookPath } from "@/lib/routes";
import { Cover } from "@/components/book/Cover";
import { DeleteEntry } from "@/components/ui/DeleteEntry";
import { landscapeUrl, naturalJacket } from "@/lib/landscapes";
import BookForm from "@/components/book/BookForm";
import ContentsManager from "@/components/book/ContentsManager";
export default async function Edit({
  params,
}: PageProps<"/library/books/[id]/edit">) {
  const { id } = await params,
    u = await requireUser(),
    d = await or404(getOwnedBookDetail(u.id, id));
  const art =
    d.book.coverUrl ??
    landscapeUrl(naturalJacket(d.book.coverStyle, d.book.title));
  return (
    <div className="reader-space binding-room edit-room">
      <div className="binding-inner">
        <Link className="folio-back" href="/library">
          <ArrowLeft size={16} />
          我的书房
        </Link>
        <div
          className="book-heading"
          style={{
            backgroundImage: `linear-gradient(95deg,#102c30ef,#162f398f 60%,#1739363b),url("${art}")`,
          }}
        >
          <Cover book={d.book} />
          <div>
            <small>
              {d.book.visibility === "public" ? "公开" : "仅自己可见"} ·{" "}
              {d.chapters.length} 章 · {d.book.noteCount} 篇笔记
            </small>
            <h1>{d.book.title}</h1>
            <Link
              className="folio-back"
              href={bookPath(u.username, d.book.slug)}
            >
              查看阅读版 <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <details className="book-settings">
          <summary>
            编辑书籍、封面与公开范围 <ChevronDown size={17} />
          </summary>
          <BookForm book={d.book} />
          <div className="binding-delete">
            <DeleteEntry
              kind="book"
              id={d.book.id}
              title={d.book.title}
              returnToStudy
            />
          </div>
        </details>
        <ContentsManager detail={d} />
      </div>
    </div>
  );
}
