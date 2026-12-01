import Link from "next/link";
import { ArrowUpRight, History } from "lucide-react";
import { listOwnRecentNotes } from "@/lib/dal/desk";
import { editNotePath } from "@/lib/routes";
import { formatShortDate } from "@/lib/utils/format";
export async function RecentWriting({ viewer }: { viewer: string }) {
  const items = await listOwnRecentNotes(viewer);
  if (!items.length) return null;
  return (
    <section className="recent-writing">
      <h2>
        <History size={19} />
        接着写
      </h2>
      <div>
        {items.map((item) => (
          <Link key={item.id} href={editNotePath(item.bookId, item.id)}>
            <span>
              <small>
                {item.bookTitle} · {formatShortDate(item.updatedAt)}
              </small>
              <strong>{item.title}</strong>
            </span>
            <ArrowUpRight size={17} />
          </Link>
        ))}
      </div>
    </section>
  );
}
