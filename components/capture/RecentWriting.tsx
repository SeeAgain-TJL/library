import Link from "next/link";
import { ArrowUpRight, History } from "lucide-react";
import { listOwnRecentNotes } from "@/lib/dal/desk";
import { editNotePath } from "@/lib/routes";
import { formatShortDate } from "@/lib/utils/format";
export async function RecentWriting({
  viewer,
  compact = false,
}: {
  viewer: string;
  compact?: boolean;
}) {
  const items = await listOwnRecentNotes(viewer, compact ? 1 : 3);
  if (!items.length)
    return compact ? null : (
      <section className="recent-writing">
        <h2>
          <History size={18} />
          接着写
        </h2>
        <p className="space-empty">写下第一篇笔记后，可以在这里继续。</p>
      </section>
    );
  if (compact) {
    const last = items[0];
    return (
      <Link className="resume-line" href={editNotePath(last.bookId, last.id)}>
        <History size={15} />
        <span>接着写</span>
        <strong>{last.title}</strong>
        <ArrowUpRight size={14} />
      </Link>
    );
  }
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
