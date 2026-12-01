"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Layout stays in normal document flow. Only the printed faces bend, so scrolling,
 * focus, deep links and no-script browsing still work without a 3D renderer. */
export function CurvedRail({
  kind,
  title,
  children,
  count,
  flat,
  tools,
}: {
  kind: "books" | "notes";
  title: string;
  children: ReactNode;
  count: number;
  flat: boolean;
  tools?: ReactNode;
}) {
  const ref = useRef<HTMLUListElement>(null),
    uid = useId();
  const [edges, setEdges] = useState({ prev: false, next: false });
  const drag = useRef<{
    x: number;
    start: number;
    moved: boolean;
    id: number;
  } | null>(null);
  const suppressClick = useRef(false);
  const label = kind === "books" ? "书架" : "笔记";
  useEffect(() => {
    const el = ref.current;
    if (!el || flat || !count) return;
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const pages = Array.from(el.children) as HTMLElement[];
    let frame = 0;
    function draw() {
      frame = 0;
      if (!el) return;
      const width = el.clientWidth,
        left = el.scrollLeft,
        scrollable = el.scrollWidth - width;
      const prev = left > 2,
        next = left < scrollable - 2;
      setEdges((old) =>
        old.prev === prev && old.next === next ? old : { prev, next },
      );
      const compact = width < 520;
      for (const card of pages) {
        const x = card.offsetLeft + card.offsetWidth / 2 - left;
        const d = Math.max(
          -1.2,
          Math.min(1.2, (x - width / 2) / Math.max(1, width / 2)),
        );
        const curve = kind === "books" ? -1 : 1;
        // The upper and lower courses bend around the same horizon.
        card.style.setProperty(
          "--pose",
          query.matches
            ? "none"
            : `perspective(590px) translateY(${curve * d * d * (compact ? 7 : 32)}px) rotateY(${-d * (compact ? 16 : 38)}deg) rotateZ(${curve * d * (compact ? 2 : 7.4)}deg) scale(${compact ? 1 + d * d * 0.07 : 0.91 + d * d * 0.31})`,
        );
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    if (pages[0]) observer.observe(pages[0]);
    el.addEventListener("scroll", schedule, { passive: true });
    query.addEventListener("change", schedule);
    draw();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", schedule);
      query.removeEventListener("change", schedule);
    };
  }, [count, flat, kind]);
  function move(direction: number) {
    const el = ref.current;
    if (!el) return;
    const first = el.children[0] as HTMLElement,
      second = el.children[1] as HTMLElement;
    if (!second || !first) return;
    el.scrollBy({
      left: direction * (second.offsetLeft - first.offsetLeft),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <section
      className="arc-course"
      data-course={kind}
      id={kind === "notes" ? "notes" : undefined}
      aria-labelledby={uid}
    >
      <header className="arc-heading">
        <div className="arc-headingText">
          <i aria-hidden="true">{kind === "books" ? "01" : "02"}</i>
          <h2 id={uid}>{title}</h2>
        </div>
        <div className="arc-controls">
          {tools}
          {!flat && (edges.prev || edges.next) && (
            <div className="arc-arrows">
              <button
                aria-label={`向前浏览${label}`}
                disabled={!edges.prev}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                aria-label={`向后浏览${label}`}
                disabled={!edges.next}
                onClick={() => move(1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          )}
        </div>
      </header>
      {count ? (
        <ul
          ref={ref}
          className={flat ? "arc-list" : "arc-rail"}
          style={{ "--slots": Math.min(4, count) } as CSSProperties}
          onKeyDown={(e) => {
            if (flat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
              return;
            const item = (e.target as HTMLElement).closest("li");
            if (!item) return;
            const next =
              e.key === "ArrowRight"
                ? item.nextElementSibling
                : e.key === "ArrowLeft"
                  ? item.previousElementSibling
                  : null;
            if (next) {
              e.preventDefault();
              next.querySelector("a")?.focus();
            }
          }}
          onPointerDown={(e) => {
            suppressClick.current = false;
            if (
              !flat &&
              e.pointerType === "mouse" &&
              e.button === 0 &&
              e.currentTarget.scrollWidth > e.currentTarget.clientWidth
            )
              drag.current = {
                x: e.clientX,
                start: e.currentTarget.scrollLeft,
                moved: false,
                id: e.pointerId,
              };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || e.pointerId !== d.id || !e.buttons) return;
            const dx = e.clientX - d.x;
            if (Math.abs(dx) > 7 && !d.moved) {
              d.moved = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.dataset.dragging = "";
            }
            if (d.moved) e.currentTarget.scrollLeft = d.start - dx;
          }}
          onPointerUp={(e) => {
            suppressClick.current = !!drag.current?.moved;
            drag.current = null;
            delete e.currentTarget.dataset.dragging;
          }}
          onPointerCancel={(e) => {
            drag.current = null;
            delete e.currentTarget.dataset.dragging;
          }}
          onClickCapture={(e) => {
            if (suppressClick.current && e.detail) {
              suppressClick.current = false;
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onDragStart={(e) => {
            if (!flat) e.preventDefault();
          }}
        >
          {children}
        </ul>
      ) : (
        <p className="arc-empty">
          {kind === "books" ? "还没有公开的书。" : "还没有公开的笔记。"}
        </p>
      )}
    </section>
  );
}
