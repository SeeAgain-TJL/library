import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { listOwnRecentNotes } from "@/lib/dal/desk";
import { editNotePath } from "@/lib/routes";
import { formatShortDate } from "@/lib/utils/format";
import { DeleteEntry } from "@/components/ui/DeleteEntry";
export async function RecentWriting({ viewer }: { viewer: string }) {
  const items = await listOwnRecentNotes(viewer, 5);
  if (!items.length) return null;
  return (
    <section className="folio-recent">
      <h2>接着写</h2>
      {items.map((item) => (
        <div className="recent-note-row" key={item.id}>
          <Link href={editNotePath(item.bookId, item.id)}>
            <small>
              {item.bookTitle} · {formatShortDate(item.updatedAt)}
            </small>
            <strong>
              {item.title}
              <ArrowUpRight size={16} />
            </strong>
            {item.excerpt && <p>{item.excerpt}</p>}
          </Link>
          <DeleteEntry kind="note" id={item.id} title={item.title} />
        </div>
      ))}
    </section>
  );
}
