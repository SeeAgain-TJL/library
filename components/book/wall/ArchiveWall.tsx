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
import { MarginalPrint } from "./MarginalPrint";
import { CurvedRail } from "./CurvedRail";

const notePath = (n: RecentNote) =>
  `${bookPath(n.authorUsername, n.bookSlug)}/notes/${n.id}`;
export function ArchiveWall({
  books,
  notes,
  entries,
}: {
  books: BookSummary[];
  notes: RecentNote[];
  entries: Record<string, ShelfEntry[]>;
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
      <CurvedRail
        kind="books"
        title="公共馆藏"
        flat={flat}
        count={books.length}
        tools={
          <button className="arc-switch" onClick={() => setFlat(!flat)}>
            {flat ? <GalleryHorizontalEnd size={15} /> : <List size={16} />}
            {flat ? "书墙" : "目录"}
          </button>
        }
      >
        {books.map((b) => (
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
              onPointerMove={(e) => {
                if (
                  flat ||
                  e.buttons ||
                  e.pointerType !== "mouse" ||
                  !window.matchMedia(
                    "(hover:hover) and (prefers-reduced-motion:no-preference)",
                  ).matches
                )
                  return;
                // Measure the still link, not the tilting jacket, so it never chases the pointer.
                const box = e.currentTarget.getBoundingClientRect();
                const t = Math.min(
                  1,
                  Math.max(0, (e.clientX - box.left) / box.width),
                );
                e.currentTarget.style.setProperty(
                  "--peek",
                  (-20 - 34 * t).toFixed(1) + "deg",
                );
              }}
              onPointerLeave={(e) =>
                e.currentTarget.style.removeProperty("--peek")
              }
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
                <Cover
                  book={b}
                  leafTitle={entries[b.id]?.[0]?.title || b.title}
                />
              </div>
              <div className="arc-colophon">
                <strong className="arc-list-title">{b.title}</strong>
                <span>{b.owner.name}</span>
                <i aria-hidden="true" />
                {b.noteCount} 篇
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
        {notes.map((n) => (
          <li key={n.id} style={{ "--binding": n.bookColor } as CSSProperties}>
            <Link
              href={notePath(n)}
              prefetch={false}
              className="arc-note"
              aria-label={`阅读《${n.title}》`}
            >
              <div className="arc-plate" aria-hidden="true">
                <MarginalPrint style={n.coverStyle} />
              </div>
              <div className="arc-page">
                <small>{n.bookTitle}</small>
                <strong>{n.title}</strong>
                {n.excerpt && <p>{n.excerpt}</p>}
                <ArrowUpRight size={14} aria-hidden="true" />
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
