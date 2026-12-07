"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ChevronLeft,
  ChevronRight,
  GalleryHorizontalEnd,
  List,
  PencilLine,
  LockKeyhole,
  Globe2,
} from "lucide-react";
import { BookPeek } from "./BookPeek";
import type { BookSummary } from "@/lib/dal/books";
import type { ShelfEntry } from "@/lib/dal/shelf";
import { bookPath, editPath } from "@/lib/routes";
import { DeleteEntry } from "@/components/ui/DeleteEntry";
import { Cover } from "./Cover";

export function Shelf({
  books,
  manage,
  title,
  entries,
}: {
  books: BookSummary[];
  manage: boolean;
  title?: string;
  entries: Record<string, ShelfEntry[]>;
}) {
  const [list, setList] = useState(false);
  const [selection, select] = useState<{
    book: BookSummary;
    jacket: HTMLElement | null;
  } | null>(null);
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ before: false, after: false });
  useEffect(() => {
    const row = rail.current;
    if (!row || list || manage) return;
    function measure() {
      if (!row) return;
      const before = row.scrollLeft > 2;
      const after = row.scrollWidth - row.clientWidth - row.scrollLeft > 2;
      setEdges((old) =>
        old.before === before && old.after === after ? old : { before, after },
      );
    }
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, [list, books.length, manage]);
  function move(direction: number) {
    const row = rail.current;
    const bay = row?.firstElementChild;
    if (row && bay)
      row.scrollBy({
        left: direction * bay.getBoundingClientRect().width,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  return (
    <div className="edition-shelf">
      <header className="shelf-heading">
        {title && <h2>{title}</h2>}
        {books.length > 0 && (
          <div className="shelf-switch" role="group" aria-label="馆藏视图">
            <button
              aria-label="书架"
              title="书架"
              aria-pressed={!list}
              onClick={() => setList(false)}
            >
              <GalleryHorizontalEnd size={15} />
              <span>书架</span>
            </button>
            <button
              aria-label="目录"
              title="目录"
              aria-pressed={list}
              onClick={() => setList(true)}
            >
              <List size={16} />
              <span>目录</span>
            </button>
          </div>
        )}
      </header>
      {books.length === 0 ? (
        manage ? (
          <div className="study-empty-shelf">
            <div className="empty-volumes" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <p>书架还是空的。</p>
            <Link className="folio-btn" href="/library/new">
              创建第一本书
            </Link>
          </div>
        ) : (
          <p className="quiet-empty">这里暂时没有书籍。</p>
        )
      ) : (
        <>
          <ul
            ref={rail}
            className={
              list ? "edition-grid edition-list" : "edition-grid print-rail"
            }
            style={{ "--occupied": Math.min(4, books.length) } as CSSProperties}
          >
            {books.map((book, index) => {
              const href = bookPath(book.owner.username, book.slug);
              function openBook(event: { preventDefault: () => void }) {
                event.preventDefault();
                select({
                  book,
                  jacket:
                    rail.current?.children[index]?.querySelector<HTMLElement>(
                      ".book-object",
                    ) ?? null,
                });
              }
              return (
                <li
                  key={book.id}
                  className="edition-item"
                  style={{ "--binding": book.color } as CSSProperties}
                >
                  <Link
                    href={href}
                    prefetch={false}
                    className="edition-object"
                    title={book.title}
                    aria-label={`翻开《${book.title}》`}
                    aria-haspopup="dialog"
                    onNavigate={openBook}
                    onPointerMove={(e) => {
                      if (e.pointerType !== "mouse") return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty(
                        "--tilt",
                        `${((e.clientX - rect.left) / rect.width - 0.5) * 16}deg`,
                      );
                    }}
                    onPointerLeave={(e) =>
                      e.currentTarget.style.removeProperty("--tilt")
                    }
                  >
                    <Cover book={book} />
                    {!list && (
                      <span className="book-pocket" aria-hidden="true" />
                    )}
                  </Link>
                  <div className="edition-info">
                    {(list || !manage) && (
                      <Link
                        className="edition-title"
                        href={href}
                        prefetch={false}
                        aria-haspopup="dialog"
                        onNavigate={openBook}
                      >
                        {book.title}
                      </Link>
                    )}
                    {manage ? (
                      <div className="shelf-management">
                        <Link
                          className="shelf-notes"
                          href={editPath(book.id) + "#contents"}
                          aria-label={`查看《${book.title}》的全部笔记`}
                        >
                          {book.visibility === "private" ? (
                            <LockKeyhole size={14} aria-label="仅自己可见" />
                          ) : (
                            <Globe2 size={14} aria-label="公开" />
                          )}
                          {book.noteCount} 篇笔记
                        </Link>
                        <Link
                          className="folio-icon"
                          title="管理书籍"
                          href={editPath(book.id)}
                          aria-label={`编辑《${book.title}》`}
                        >
                          <PencilLine size={16} />
                        </Link>
                        <DeleteEntry
                          kind="book"
                          id={book.id}
                          title={book.title}
                        />
                      </div>
                    ) : (
                      <div className="edition-meta">
                        <span>{book.owner.name}</span>
                        <span>{book.noteCount} 篇</span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {!manage && !list && (edges.before || edges.after) && (
            <div className="rail-paging">
              <button
                aria-label="向前浏览书架"
                disabled={!edges.before}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                aria-label="向后浏览书架"
                disabled={!edges.after}
                onClick={() => move(1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          )}
        </>
      )}
      {selection && (
        <BookPeek
          book={selection.book}
          jacket={selection.jacket}
          manage={manage}
          entries={entries[selection.book.id] ?? []}
          onClose={() => select(null)}
        />
      )}
    </div>
  );
}
