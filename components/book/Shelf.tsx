"use client";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { BookPeek } from "./BookPeek";
import type { BookSummary } from "@/lib/dal/books";
import type { ShelfEntry } from "@/lib/dal/shelf";
import { bookPath, editPath } from "@/lib/routes";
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
  const [list, setList] = useState(false),
    [open, setOpen] = useState<BookSummary | null>(null);
  return (
    <div
      className="edition-shelf"
      style={
        {
          "--shelf-count": Math.min(4, Math.max(1, books.length)),
        } as CSSProperties
      }
    >
      <header className="shelf-heading">
        {title && <h2>{title}</h2>}
        {books.length > 0 && (
          <div className="shelf-switch" role="group" aria-label="馆藏视图">
            <button aria-pressed={!list} onClick={() => setList(false)}>
              书架
            </button>
            <button aria-pressed={list} onClick={() => setList(true)}>
              目录
            </button>
          </div>
        )}
      </header>
      {books.length === 0 ? (
        <p className="quiet-empty">
          {manage ? "书架还是空的。" : "这里暂时没有书籍。"}
        </p>
      ) : (
        <ul className={list ? "edition-grid edition-list" : "edition-grid"}>
          {books.map((book) => {
            const href = bookPath(book.owner.username, book.slug);
            function openBook(event: { preventDefault: () => void }) {
              event.preventDefault();
              setOpen(book);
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
                  aria-label={`翻开《${book.title}》`}
                  aria-haspopup="dialog"
                  onNavigate={openBook}
                >
                  <Cover book={book} />
                </Link>
                <div className="edition-info">
                  <Link
                    className="edition-title"
                    href={href}
                    prefetch={false}
                    onNavigate={openBook}
                  >
                    {book.title}
                  </Link>
                  <div className="edition-meta">
                    <span>
                      {manage
                        ? book.visibility === "private"
                          ? "仅自己可见"
                          : "公开"
                        : book.owner.name}
                    </span>
                    <span>{book.noteCount} 篇</span>
                    {manage && (
                      <Link
                        className="shelf-edit"
                        href={editPath(book.id)}
                        aria-label={`编辑《${book.title}》`}
                      >
                        编辑
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {open && (
        <BookPeek
          book={open}
          manage={manage}
          entries={entries[open.id] ?? []}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
