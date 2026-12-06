"use client";
import "@fontsource/noto-serif-sc/600.css";
import "./hall.css";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  LibraryBig,
  MoveHorizontal,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Expand,
} from "lucide-react";
import PlateViewer from "@/components/book/PlateViewer";
import { plates } from "@/components/book/plates";
import type { Exhibit, PlateKey } from "./exhibits";
import { jacketSrc, jacketKind } from "./jackets";
import type { Hall } from "./scene";

let enteredThisDocument = false;
type Phase = "boot" | "intro" | "hall" | "flat";
const two = (n: number) => String(n).padStart(2, "0");

/** A gallery corridor that settles on the collection wall. */
export function NightHall({ exhibits }: { exhibits: Exhibit[] }) {
  const router = useRouter();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hall = useRef<Hall | null>(null);
  const at = useRef(0);
  const catalogue = useRef<HTMLElement>(null);
  const indexButton = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("boot");
  const [plate, setPlate] = useState<PlateKey | null>(null);
  const [visible, setVisible] = useState(true);
  const [hovered, setHovered] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const count = exhibits.length;
  const current = exhibits[index] ?? exhibits[0];

  const pick = useCallback((i: number) => {
    catalogue.current?.hidePopover();
    at.current = i;
    setIndex(i);
    setOpen(true);
  }, []);

  const go = useCallback(
    (next: number, dir?: number) => {
      if (!count) return;
      const target = ((next % count) + count) % count;
      if (hall.current)
        hall.current.select(target, dir ?? (target >= at.current ? 1 : -1));
      else pick(target);
    },
    [count, pick],
  );

  const close = useCallback(() => {
    if (hall.current) hall.current.close();
    else setOpen(false);
    indexButton.current?.focus({ preventScroll: true });
  }, []);

  const enter = useCallback(
    (ex: Exhibit) => {
      if (ex.href) router.push(ex.href);
      else setPlate(ex.art);
    },
    [router],
  );

  useEffect(() => {
    const el = canvas.current;
    if (!el || !exhibits.length) return;
    let cancelled = false;
    let made: Hall | null = null;
    function showFlat() {
      made?.dispose();
      made = hall.current = null;
      if (!cancelled) setPhase("flat");
    }
    el.addEventListener("webglcontextlost", showFlat);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const compact = matchMedia("(max-width: 720px)").matches;
    (async () => {
      try {
        const [{ createHall }, paint] = await Promise.all([
          import("./scene"),
          import("./paint"),
        ]);
        const [art] = await Promise.all([
          paint.loadArt(exhibits),
          paint.loadFonts(exhibits),
        ]);
        if (cancelled) return;
        const atlas = paint.buildAtlas(exhibits, art, compact ? 256 : 512);
        // A fresh document (including reload) gets the full entrance. Only shorten in-app returns.
        const intro =
          reduced || at.current !== 0
            ? "none"
            : enteredThisDocument
              ? "short"
              : "full";
        made = createHall({
          canvas: el,
          atlas,
          mural: art.mural,
          start: at.current,
          intro,
          compact,
          hero: (i) => paint.paintHero(exhibits[i], art, compact ? 1024 : 1600),
          onHover: setHovered,
          onPick: pick,
          onHero: () => enter(exhibits[at.current]),
          onSettled: () => setPhase("hall"),
          onOpen: setOpen,
        });
        enteredThisDocument = true;
        hall.current = made;
        if (intro !== "none") setPhase("intro");
        made.setRunning(true);
      } catch (error) {
        console.warn("Night hall fell back to the flat view.", error);
        showFlat();
      }
    })();
    return () => {
      cancelled = true;
      el.removeEventListener("webglcontextlost", showFlat);
      made?.dispose();
      hall.current = null;
    };
  }, [exhibits, pick, enter]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      threshold: 0.02,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const sync = () => hall.current?.setRunning(visible && !document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [visible, phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (!visible || plate || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t?.closest(
          "input, textarea, select, [contenteditable='true'], [role='dialog']",
        )
      )
        return;
      if (e.key === "Escape" && phase === "intro") hall.current?.skip();
      if (catalogue.current?.matches(":popover-open")) return;
      if (t && t !== document.body && !root.current?.contains(t)) return;
      if (e.key === "Escape" && open) close();
      if (phase !== "hall" && phase !== "flat") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(at.current + 1, 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(at.current - 1, -1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, phase, plate, go, open, close]);

  if (!current) return null;
  const ready = phase === "hall" || phase === "flat";
  return (
    <section
      id="catalogue"
      ref={root}
      className="night-hall"
      data-phase={phase}
      data-open={open}
      aria-label="馆藏展厅"
    >
      <div
        className="hall-backdrop"
        aria-hidden="true"
        style={{
          backgroundImage:
            phase === "flat" && open
              ? `url(/art/${plates[current.art].file}-1400.webp)`
              : phase === "flat"
                ? "url(/art/fuji-blue-hour.webp)"
                : undefined,
        }}
      />
      <canvas ref={canvas} className="hall-canvas" aria-hidden="true" />
      <picture
        className="hall-poster"
        style={{
          backgroundImage:
            "url(data:image/webp;base64,UklGRuQBAABXRUJQVlA4INgBAABwCQCdASowAB4APq1GmUqmJCKhtUwAwBWJYwDGCvE1WDR62eWBxkd8jfXlljCxELy1MkjTX981lKGe6jJPFOIvRR0Fk0eJ9AunyqpW6e4aifKECYAA/vXZDB0lutYZSJs0iPcBzQeCp7MqK/om83VH88l8xRdV8ykEJKDHVjOtNjz+8XGPzE8eh81PPFtbOTlmvLM2B/oUQj4Ux2kDbirvc0WrJgEhEH90QmxaQq9mPpbEfFUW+LCLDIwFO9D/KGgne0NEyeFetsd9PKQ/3V6XqyPpx9qKn5Lmslix+GOP1IkZOPsDtbGNQeaF6VQwijfViqshXbLv4eyWVCtljVyOOX1eZ8RNBePpyW5YPU76zjPv/KdrPIv7/1OBoXqo/9yTNv7+ttaCWST+rf9pZCjjfH4b8zCxP70IpCFXiB9eu8PoPwE65pXyb6TGO3V18ZLcvpU64pzGdaJfMIBdbsSwaC4xwBlLZwL8D4mF0KWoVceqpJvUr/vZqmVeDIGINgj7gCMcwNMwIhf959J6tyijnzE06cU7Un0aufD+QB2jySlHBxHi9++CE/5TiwfSBsjcu7n8A5s3QX9ORKGhUoS1BqnMhGtcbs9IEnbkx0LXKRXRgb2SZUAA)",
        }}
      >
        <source
          media="(max-width: 720px)"
          srcSet="/art/hall-entrance-mobile.webp"
        />
        <Image
          src="/art/hall-entrance-desktop.webp"
          width={1120}
          height={700}
          alt=""
          unoptimized
          loading="eager"
          fetchPriority="high"
        />
      </picture>

      {phase === "flat" && !open && (
        <div className="hall-flat-wall" aria-label="馆藏展品">
          {exhibits.map((ex, i) => (
            <button
              key={ex.id}
              type="button"
              aria-label={ex.title}
              onClick={() => go(i)}
              style={{
                backgroundImage: `linear-gradient(180deg, #08101388, transparent 22%, transparent 44%, #080f14e8), url(${jacketSrc(i)})`,
              }}
            >
              <small>
                {jacketKind[ex.kind]} · {two(i + 1)}
              </small>
              <strong>{ex.title}</strong>
            </button>
          ))}
        </div>
      )}
      {phase === "intro" && (
        <button
          type="button"
          className="hall-skip"
          onClick={() => hall.current?.skip()}
        >
          跳过 <kbd>Esc</kbd>
        </button>
      )}

      {ready && (
        <div className="hall-tools">
          {open && (
            <button type="button" className="hall-return" onClick={close}>
              <ArrowLeft size={15} aria-hidden="true" /> 返回书墙
            </button>
          )}
          <button
            ref={indexButton}
            type="button"
            className="hall-index-toggle"
            popoverTarget="hall-catalogue"
          >
            <LibraryBig size={16} aria-hidden="true" /> 馆藏索引{" "}
            <small>{two(count)}</small>
          </button>
        </div>
      )}
      <nav
        ref={catalogue}
        popover="auto"
        id="hall-catalogue"
        className="hall-index"
        aria-label="展品索引"
      >
        <p>
          馆藏索引 <span>{two(count)} 件</span>
        </p>
        <ol>
          {exhibits.map((e, i) => (
            <li key={e.id}>
              <button
                type="button"
                aria-current={open && i === index ? "true" : undefined}
                onClick={() => go(i)}
              >
                <span>{two(i + 1)}</span>
                {e.title}
              </button>
            </li>
          ))}
        </ol>
        <a
          className="hall-credits"
          href="/art/landscapes/CREDITS.txt"
          target="_blank"
          rel="noopener"
        >
          封面摄影来源 ↗
        </a>
        <a
          className="hall-credits"
          href="/art/fuji-blue-hour-credits.txt"
          target="_blank"
          rel="noopener"
        >
          湖景摄影来源 ↗
        </a>
      </nav>

      <div className="hall-rail" hidden={!ready || !open}>
        <div className="hall-caption" aria-live="polite">
          <div key={current.id} className="hall-caption-inner">
            <p className="hall-kicker">
              <span>
                {two(index + 1)} / {two(count)}
              </span>{" "}
              {current.kicker}
            </p>
            <h2
              id="hall-title"
              className="hall-title"
              data-long={Array.from(current.title).length > 6 || undefined}
              aria-label={current.title}
            >
              {current.title}
            </h2>
            <p className="hall-byline">{current.byline}</p>
            <p className="hall-line">“{current.line}”</p>
            <div className="hall-actions">
              {current.href ? (
                <>
                  <Link href={current.href} className="hall-enter">
                    走进去 <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <a
                    href={current.href}
                    target="_blank"
                    rel="noopener"
                    className="hall-tab"
                  >
                    新标签打开 <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </>
              ) : (
                <button
                  type="button"
                  className="hall-enter"
                  onClick={() => setPlate(current.art)}
                >
                  放大原图 <Expand size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {ready && (
        <footer className="hall-footer">
          <div className="hall-wall-label" hidden={open}>
            <h1>馆藏展厅</h1>
            <p>
              {phase === "hall" && hovered !== null && exhibits[hovered] ? (
                <>
                  <ArrowUpRight size={17} aria-hidden="true" />
                  {exhibits[hovered].title}
                </>
              ) : phase === "flat" ? (
                "点选展品翻阅"
              ) : (
                <>
                  <MoveHorizontal size={17} aria-hidden="true" /> 横向拖动 ·
                  点书翻阅
                </>
              )}
            </p>
          </div>
          <div className="hall-dock" aria-label="切换展品">
            <button
              type="button"
              aria-label="上一件展品"
              onClick={() => go(index - 1, -1)}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="下一件展品"
              onClick={() => go(index + 1, 1)}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </footer>
      )}

      {plate && (
        <PlateViewer
          plate={plates[plate]}
          detail={false}
          onClose={() => setPlate(null)}
        />
      )}
    </section>
  );
}
