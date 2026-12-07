import { randomInt } from "node:crypto";
import { jacketGroups } from "@/lib/landscapes";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BookForm from "@/components/book/BookForm";
import { requireUser } from "@/lib/auth/session";
export default async function NewBook() {
  await requireUser("/library/new");
  return (
    <div className="reader-space binding-room">
      <div className="binding-inner">
        <Link className="folio-back" href="/library">
          <ArrowLeft size={16} />
          我的书房
        </Link>
        <h1>新建书籍</h1>
        <BookForm
          initialStyle={
            jacketGroups[0].keys[randomInt(jacketGroups[0].keys.length)]
          }
        />
      </div>
    </div>
  );
}
