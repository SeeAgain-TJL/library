import Link from "next/link";
import BookForm from "@/components/book/BookForm";
import { requireUser } from "@/lib/auth/session";
export default async function NewBook() {
  await requireUser("/library/new");
  return (
    <>
      <Link className="back" href="/library">
        ← 返回书房
      </Link>
      <p className="eyebrow">BINDERY ／ 装订室</p>
      <h1>装订一本新书</h1>
      <BookForm />
    </>
  );
}
