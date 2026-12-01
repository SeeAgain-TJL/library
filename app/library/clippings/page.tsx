import Link from "next/link";
import { LockKeyhole, ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  findClipping,
  listClippings,
  clippingPageSize,
} from "@/lib/dal/clippings";
import {
  ClippingForm,
  ClippingCard,
} from "@/components/clippings/ClippingForm";
import { featuredVerse } from "@/components/clippings/featured";
import { formatDate } from "@/lib/utils/format";

export default async function Clippings({
  searchParams,
}: PageProps<"/library/clippings">) {
  const p = await searchParams;
  const featured = p.from === "verse";
  const page =
    typeof p.p === "string" && /^[1-9]\d{0,5}$/.test(p.p) ? Number(p.p) : 1;
  const base = "/library/clippings";
  const user = await requireUser(
    base + (featured ? "?from=verse" : page > 1 ? `?p=${page}` : ""),
  );
  const entry = typeof p.entry === "string" ? p.entry : null;
  const entries = entry
    ? await findClipping(user.id, entry)
    : await listClippings(user.id, page);
  return (
    <div className="clipping-desk">
      <Link className="clipping-back" href="/library">
        <ChevronLeft size={16} />
        我的书房
      </Link>
      <header>
        <h1>摘抄本</h1>
        <span>
          <LockKeyhole size={14} />
          仅自己可见
        </span>
      </header>
      {entry && (
        <Link className="clipping-back" href={base}>
          查看全部摘句 ↗
        </Link>
      )}
      {entry && !entries.length && <p>找不到这条摘句。</p>}
      {!entry && page === 1 && (
        <ClippingForm
          key={featured ? "verse" : "blank"}
          initial={featured ? featuredVerse : undefined}
        />
      )}
      {entries.length > 0 && (
        <section>
          <h2>收下的句子</h2>
          <ul className="clipping-list">
            {entries.slice(0, clippingPageSize).map((entry) => (
              <ClippingCard
                key={entry.id}
                entry={entry}
                date={formatDate(entry.createdAt)}
              />
            ))}
          </ul>
        </section>
      )}
      {(page > 1 || entries.length > clippingPageSize) && (
        <nav className="tools" aria-label="摘抄分页">
          {page > 1 && <Link href={`${base}?p=${page - 1}`}>上一页</Link>} 第{" "}
          {page} 页{" "}
          {entries.length > clippingPageSize && (
            <Link href={`${base}?p=${page + 1}`}>下一页</Link>
          )}
        </nav>
      )}
    </div>
  );
}
