"use client";
import "./wall.css";
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, GalleryHorizontalEnd, List } from "lucide-react";
import type { BookSummary } from "@/lib/dal/books";
import type { RecentNote } from "@/lib/dal/notes";
import type { ShelfEntry } from "@/lib/dal/shelf";
import { bookPath } from "@/lib/routes";
import { Cover } from "../Cover";
import { BookPeek } from "../BookPeek";
import { RandomNote } from "../RandomNote";
import { CurvedRail } from "./CurvedRail";

const folio = (i: number) => String(i + 1).padStart(2, "0");
const notePath = (n: RecentNote) =>
  `${bookPath(n.authorUsername, n.bookSlug)}/notes/${n.id}`;
// A single vanishing line for both courses rather than independent tilted tiles.
function Chamber() {
  return (
    <svg
      className="arc-chamber"
      viewBox="0 0 1200 510"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor">
        <path d="M-80 16 Q600 140 1280 16 M-80 206 Q600 274 1280 206 M-80 257 Q600 273 1280 257 M-80 503 Q600 376 1280 503" />
        {[-180, 60, 220, 430, 600, 770, 980, 1140, 1380].map((x) => (
          <path
            key={x}
            opacity=".4"
            d={`M${x} -36 Q${600 + (x - 600) * 0.76} 245 ${x} 540`}
          />
        ))}
      </g>
    </svg>
  );
}
function Ink({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 98 55"
      className="arc-ink"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
    >
      {index % 3 === 0 ? (
        <g transform="rotate(-24 49 29)">
          {[9, 17, 25, 34].map((rx) => (
            <ellipse key={rx} cx="49" cy="29" rx={rx} ry="20" />
          ))}
          <ellipse cx="49" cy="28" rx="46" ry="6" />
          <circle cx="92" cy="30" r="2.5" fill="currentColor" />
        </g>
      ) : index % 3 === 1 ? (
        <g>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={`M${4 + 5 * i} 55V35a${34 - 4 * i} ${34 - 4 * i} 0 0 1 ${68 - 8 * i} 0v20`}
            />
          ))}
        </g>
      ) : (
        <g>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} d={`M0 ${30 + i * 4}q22 ${-18 + i} 49 -2t49 -4`} />
          ))}
          <circle cx="72" cy="12" r="7" fill="currentColor" />
        </g>
      )}
    </svg>
  );
}
export function ArchiveWall({
  books,
  notes,
  entries,
  offset = 0,
}: {
  books: BookSummary[];
  notes: RecentNote[];
  entries: Record<string, ShelfEntry[]>;
  offset?: number;
}) {
  const [flat, setFlat] = useState(false),
    [opened, open] = useState<{
      book: BookSummary;
      jacket: HTMLElement | null;
    } | null>(null);
  const jackets = useRef(new Map<string, HTMLAnchorElement>());
  return (
    <div
      className="arc-wall"
      data-view={flat ? "list" : "wall"}
      data-archive-wall=""
    >
      {!flat && <Chamber />}
      <CurvedRail
        kind="books"
        title="公共馆藏"
        flat={flat}
        count={books.length}
        tools={
          <div className="arc-switch" role="group" aria-label="馆藏视图">
            <button aria-pressed={!flat} onClick={() => setFlat(false)}>
              <GalleryHorizontalEnd size={14} />
              书墙
            </button>
            <button aria-pressed={flat} onClick={() => setFlat(true)}>
              <List size={15} />
              目录
            </button>
          </div>
        }
      >
        {books.map((b, i) => (
          <li key={b.id} style={{ "--binding": b.color } as CSSProperties}>
            <Link
              ref={(el) => {
                if (el) jackets.current.set(b.id, el);
                else jackets.current.delete(b.id);
              }}
              prefetch={false}
              className="arc-book"
              href={bookPath(b.owner.username, b.slug)}
              aria-label={`翻开《${b.title}》`}
              aria-haspopup="dialog"
              onNavigate={(e) => {
                e.preventDefault();
                open({
                  book: b,
                  jacket:
                    jackets.current
                      .get(b.id)
                      ?.querySelector<HTMLElement>(".book-object") ?? null,
                });
              }}
            >
              <div className="arc-cover">
                <Cover book={b} />
              </div>
              <div className="arc-flyleaf">
                <small className="arc-imprint">VOL. {folio(i + offset)}</small>
                <strong className="arc-list-title">{b.title}</strong>
                <div className="arc-contents">
                  {entries[b.id]?.length ? (
                    <ol>
                      {entries[b.id].slice(0, 2).map((item, j) => (
                        <li key={item.id}>
                          <i>{folio(j)}</i>
                          <span>{item.title}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <span>{b.description || "还没有公开笔记"}</span>
                  )}
                </div>
                <span className="arc-byline">{b.owner.name}</span>
                <span className="arc-turn">
                  {b.noteCount} 篇 <ArrowUpRight size={14} />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </CurvedRail>
      <CurvedRail
        kind="notes"
        title="最近的笔记"
        flat={flat}
        count={notes.length}
        tools={
          notes.length > 0 ? <RandomNote paths={notes.map(notePath)} /> : null
        }
      >
        {notes.map((n, i) => (
          <li key={n.id} style={{ "--binding": n.bookColor } as CSSProperties}>
            <Link
              href={notePath(n)}
              prefetch={false}
              className="arc-note"
              aria-label={`阅读《${n.title}》`}
            >
              <div className="arc-recto">
                <small className="arc-imprint">Nº {folio(i)}</small>
                <strong>{n.title}</strong>
                <Ink index={i} />
              </div>
              <div className="arc-verso">
                <small>{n.bookTitle}</small>
                <p>{n.excerpt || n.title}</p>
                <span className="arc-turn">
                  阅读全文 <ArrowUpRight size={13} />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </CurvedRail>
      {opened && (
        <BookPeek
          book={opened.book}
          jacket={opened.jacket}
          entries={entries[opened.book.id] ?? []}
          manage={false}
          onClose={() => open(null)}
        />
      )}
    </div>
  );
}
