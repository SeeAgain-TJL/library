import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { getOwnedBookDetail } from "@/lib/dal";
import { or404 } from "@/lib/dal/page";
import { bookPath } from "@/lib/routes";
import BookForm from "@/components/book/BookForm";
import ContentsManager from "@/components/book/ContentsManager";
export default async function Edit({
  params,
}: PageProps<"/library/books/[id]/edit">) {
  const { id } = await params,
    u = await requireUser(),
    d = await or404(getOwnedBookDetail(u.id, id));
  return (
    <>
      <Link className="back" href="/library">
        ← 返回书房
      </Link>
      <p className="eyebrow">VOLUME WORKSHOP ／ 编纂室</p>
      <h1>{d.book.title}</h1>
      <Link className="under" href={bookPath(u.username, d.book.slug)}>
        查看阅读版 ↗
      </Link>
      <details className="fold">
        <summary>编辑书籍、封面与公开范围</summary>
        <BookForm book={d.book} />
      </details>
      <ContentsManager detail={d} />
    </>
  );
}
