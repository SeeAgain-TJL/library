"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { BookSummary } from "@/lib/dal/books";
import type { ShelfEntry } from "@/lib/dal/shelf";
import { bookPath } from "@/lib/routes";
import { Cover } from "./Cover";

type Turn = { from: number; to: number; sequence: number };

export function BookPeek({
  book,
  entries,
  manage,
  onClose,
}: {
  book: BookSummary;
  entries: ShelfEntry[];
  manage: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const [turn, setTurn] = useState<Turn>({ from: 0, to: 0, sequence: 0 });
  const base = bookPath(book.owner.username, book.slug);
  const entry = entries[turn.to - 1];
  const faceIndex = turn.to > turn.from ? turn.from : turn.to;
  const face = entries[faceIndex - 1];
  function step(amount: number) {
    setTurn((current) => {
      const next = Math.max(0, Math.min(entries.length, current.to + amount));
      return next === current.to
        ? current
        : { from: current.to, to: next, sequence: current.sequence + 1 };
    });
  }
  useLayoutEffect(() => {
    const el = dialog.current!;
    const overflow = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="folio-dialog"
      aria-label={book.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          step(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div
        className="folio-frame"
        style={{ "--binding": book.color } as CSSProperties}
      >
        <button className="folio-close" aria-label="合上预览" onClick={onClose}>
          <X size={18} />
        </button>
        <div
          className="folio-spread"
          onTouchStart={(e) => {
            gesture.current =
              e.touches.length === 1
                ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
                : null;
          }}
          onTouchCancel={() => {
            gesture.current = null;
          }}
          onTouchEnd={(e) => {
            const start = gesture.current;
            gesture.current = null;
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.x,
              dy = e.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) > 55 && Math.abs(dx) > 1.6 * Math.abs(dy))
              step(dx < 0 ? 1 : -1);
          }}
        >
          <aside className="folio-endpaper">
            <div className="ex-libris">
              <Cover book={book} />
              <span>{book.owner.name}</span>
            </div>
          </aside>
          <section className="folio-leaf" aria-live="polite">
            <small className="folio-kicker">
              {entry ? entry.chapter : "目录"}
            </small>
            <h2>{entry ? entry.title : book.title}</h2>
            {entry ? (
              <>
                {entry.excerpt && (
                  <p className="sample-body">{entry.excerpt}</p>
                )}
                <Link
                  className="sample-read"
                  href={`${base}/notes/${entry.id}`}
                >
                  阅读全文 <ArrowRight size={16} />
                </Link>
              </>
            ) : (
              <>
                {entries.length ? (
                  <ol className="contents-lines">
                    {entries.map((item) => (
                      <li key={item.id}>
                        <Link href={`${base}/notes/${item.id}`}>
                          {item.title}
                          <ArrowRight size={14} />
                        </Link>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="quiet-empty">
                    {manage ? "这本书还没有笔记。" : "暂时没有公开笔记。"}
                  </p>
                )}
                <Link href={base} className="sample-read">
                  完整目录 <ArrowRight size={16} />
                </Link>
              </>
            )}
          </section>
          {turn.sequence === 0 ? (
            <div className="opening-cover" aria-hidden="true">
              <Cover book={book} />
            </div>
          ) : (
            <div
              aria-hidden="true"
              key={turn.sequence}
              className={
                "turning-leaf " + (turn.to > turn.from ? "forward" : "backward")
              }
            >
              <div className="leaf-face">
                <small className="folio-kicker">
                  {face?.chapter ?? "目录"}
                </small>
                <h2>{face?.title ?? book.title}</h2>
                {face ? (
                  <p>{face.excerpt}</p>
                ) : (
                  <ol className="printed-contents">
                    {entries.map((item) => (
                      <li key={item.id}>{item.title}</li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}
        </div>
        <footer className="folio-controls">
          <button
            aria-label="上一页"
            disabled={!turn.to}
            onClick={() => step(-1)}
          >
            <ChevronLeft size={17} />
            上一页
          </button>
          <output>
            {turn.to + 1} / {entries.length + 1}
          </output>
          <button
            aria-label="下一页"
            disabled={turn.to === entries.length}
            onClick={() => step(1)}
          >
            下一页
            <ChevronRight size={17} />
          </button>
        </footer>
      </div>
    </dialog>
  );
}
