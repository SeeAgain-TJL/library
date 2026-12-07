"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { BookSummary } from "@/lib/dal/books";
import type { ShelfEntry } from "@/lib/dal/shelf";
import { bookPath, editPath } from "@/lib/routes";
import { Cover } from "./Cover";

type Turn = { from: number; to: number; sequence: number };

export function BookPeek({
  book,
  entries,
  jacket,
  manage,
  onClose,
}: {
  book: BookSummary;
  entries: ShelfEntry[];
  jacket: HTMLElement | null;
  manage: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  const spread = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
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
  // The duplicate travels in the dialog's top layer, between the actual jacket and the page.
  function fly(reverse: boolean) {
    const clone = flight.current;
    const leaf = spread.current?.querySelector(".folio-leaf");
    if (
      !clone ||
      !jacket ||
      !leaf ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const a = jacket.getBoundingClientRect(),
      b = leaf.getBoundingClientRect();
    if (!a.width || !b.width) return;
    Object.assign(clone.style, {
      width: b.width + "px",
      height: b.height + "px",
      left: b.left + "px",
      top: b.top + "px",
    });
    const small = {
      transform:
        "translate(" +
        (a.left - b.left) +
        "px," +
        (a.top - b.top) +
        "px) scale(" +
        a.width / b.width +
        "," +
        a.height / b.height +
        ")",
      opacity: 1,
    };
    const large = { transform: "translate(0,0) scale(1)", opacity: 1 };
    return clone.animate(reverse ? [large, small] : [small, large], {
      duration: reverse ? 260 : 340,
      easing: "cubic-bezier(.22,.72,.22,1)",
    });
  }
  function closeBook() {
    if (closing.current) return;
    closing.current = true;
    const motion = fly(true);
    if (!motion) {
      onClose();
      return;
    }
    dialog.current?.setAttribute("data-closing", "");
    motion.finished.then(onClose, onClose);
  }
  useLayoutEffect(() => {
    const el = dialog.current!;
    const overflow = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    const trip = fly(false);
    jacket?.setAttribute("data-in-hand", "");
    return () => {
      trip?.cancel();
      jacket?.removeAttribute("data-in-hand");
      el.close();
      document.body.style.overflow = overflow;
    };
    // The launch geometry belongs to this one selected book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jacket]);
  return (
    <dialog
      ref={dialog}
      className="folio-dialog"
      aria-label={book.title}
      onCancel={(e) => {
        e.preventDefault();
        closeBook();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) closeBook();
      }}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          step(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div className="book-flight" ref={flight} aria-hidden="true">
        <Cover book={book} />
      </div>
      <div
        className="folio-frame"
        style={{ "--binding": book.color } as CSSProperties}
      >
        <button
          className="folio-close"
          aria-label="合上预览"
          onClick={closeBook}
        >
          <X size={18} />
        </button>
        <div
          ref={spread}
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
                <Link
                  href={manage ? editPath(book.id) + "#contents" : base}
                  className="sample-read"
                >
                  {manage
                    ? entries.length
                      ? "管理笔记"
                      : "开始写作"
                    : "完整目录"}{" "}
                  <ArrowRight size={16} />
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
