import Link from "next/link";
import { LockKeyhole, ChevronLeft, Feather, Bookmark } from "lucide-react";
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

import "../reader-spaces.css";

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
  const compose = !entry && page === 1;
  return (
    <div className="reader-space clip-room">
      <header className="space-cover clip-cover">
        <Link className="space-imprint" href="/library">
          <ChevronLeft size={15} />
          我的书房
        </Link>
        <h1>摘抄本</h1>
        <span className="clip-privacy">
          <LockKeyhole size={14} />
          仅自己可见
        </span>
      </header>
      <div className="room-desk">
        <div className="clip-layout" data-compose={compose}>
          {compose && (
            <section
              className="clip-compose"
              id="clip-compose"
              aria-labelledby="compose-title"
            >
              <h2 id="compose-title">
                <Feather size={19} />
                摘一句
              </h2>
              <ClippingForm
                key={featured ? "verse" : "blank"}
                initial={featured ? featuredVerse : undefined}
              />
            </section>
          )}
          <section
            className="clip-collection"
            aria-labelledby="collection-title"
          >
            <div className="clip-section-head">
              <h2 id="collection-title">
                <Bookmark size={18} />
                收下的句子
              </h2>
              {entry && <Link href={base}>查看全部摘句 ↗</Link>}
              {!compose && !entry && (
                <Link href={base + "#clip-compose"}>摘一句 ↗</Link>
              )}
            </div>
            {entries.length === 0 ? (
              <p className="clip-empty">
                {entry
                  ? "找不到这条摘句。"
                  : page > 1
                    ? "这一页没有摘句。"
                    : "还没有摘句。遇到想留下的文字，抄在这里。"}
              </p>
            ) : (
              <ul className="clipping-list">
                {entries.slice(0, clippingPageSize).map((item) => (
                  <ClippingCard
                    key={item.id}
                    entry={item}
                    date={formatDate(item.createdAt)}
                  />
                ))}
              </ul>
            )}
            {!entry && (page > 1 || entries.length > clippingPageSize) && (
              <nav className="clip-pages" aria-label="摘抄分页">
                {page > 1 && <Link href={`${base}?p=${page - 1}`}>上一页</Link>}
                <span>第 {page} 页</span>
                {entries.length > clippingPageSize && (
                  <Link href={`${base}?p=${page + 1}`}>下一页</Link>
                )}
              </nav>
            )}
          </section>
        </div>
        <footer className="space-credits">
          <a
            href="/art/bamboo-credits.txt"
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
