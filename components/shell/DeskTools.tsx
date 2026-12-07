"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, FileText, Quote, Search, X } from "lucide-react";
import { Capture } from "@/components/capture/Capture";
import { isTyping, openSearch, type CaptureTab } from "@/lib/client/bus";
import type { SearchItem } from "@/app/api/search/route";

function Finder({ initial, close }: { initial: string; close: () => void }) {
  const field = useRef<HTMLInputElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<{
    term: string;
    items: SearchItem[];
    error?: string;
  } | null>(null);
  const term = query.trim();
  useEffect(() => {
    if (!term) return;
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(term)}`,
          { cache: "no-store", signal: abort.signal },
        );
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!abort.signal.aborted) setResult({ term, items: data.items });
      } catch {
        if (!abort.signal.aborted)
          setResult({ term, items: [], error: "搜索暂时不可用，请稍后再试。" });
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [term]);
  const ready = term && result?.term === term ? result : null;
  return (
    <section
      className="finder"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey)
          return;
        const fromField = e.target === field.current;
        const count = ready?.items.length ?? 0;
        const at = links.current.findIndex((link) => link === e.target);
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          close();
          return;
        }
        if (!count || (!fromField && at < 0)) return;
        if (e.key === "Enter" && fromField) {
          e.preventDefault();
          links.current[0]?.click();
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          if (e.key === "ArrowUp" && at === 0) field.current?.focus();
          else
            links.current[
              e.key === "ArrowDown"
                ? (at + 1) % count
                : fromField
                  ? count - 1
                  : at - 1
            ]?.focus();
        }
      }}
    >
      <header>
        <label className="find-field">
          <Search size={20} />
          <input
            ref={field}
            autoFocus
            type="search"
            aria-label="搜索"
            value={query}
            maxLength={100}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索"
          />
        </label>
        <button
          type="button"
          className="tool-x"
          onClick={close}
          aria-label="关闭搜索"
        >
          <X size={18} />
        </button>
      </header>
      <div role="status" className="finder-status">
        {!term
          ? null
          : !ready
            ? "正在翻找…"
            : ready.error ||
              (ready.items.length
                ? `${ready.items.length} 条匹配`
                : `没有找到“${term}”`)}
      </div>
      {ready && (
        <ul>
          {ready.items.map((item, i) => {
            const Icon =
              item.kind === "note"
                ? FileText
                : item.kind === "book"
                  ? BookOpen
                  : Quote;
            return (
              <li key={item.href}>
                <Link
                  ref={(node) => {
                    links.current[i] = node;
                  }}
                  href={item.href}
                  onClick={close}
                >
                  <Icon size={19} />
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </span>
                  {item.mine && <em>我的</em>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
export function DeskTools({ viewer }: { viewer: string | null }) {
  const search = useRef<HTMLDialogElement>(null),
    capture = useRef<HTMLDialogElement>(null);
  const [initial, setInitial] = useState<string | null>(null);
  useEffect(() => {
    const showCapture = (event: Event) => {
      if (document.querySelector("dialog[open]")) return;
      if (!document.querySelector(".capture-paper[data-inline]"))
        capture.current?.showModal();
      window.dispatchEvent(
        new CustomEvent("desk:focus", {
          detail: (event as CustomEvent<CaptureTab>).detail,
        }),
      );
    };
    const showSearch = (event: Event) => {
      if (document.querySelector("dialog[open]")) return;
      setInitial((event as CustomEvent<string>).detail || "");
      search.current?.showModal();
    };
    const key = (e: KeyboardEvent) => {
      if (
        !e.isComposing &&
        !document.querySelector("dialog[open]") &&
        ((e.key === "/" &&
          !isTyping(e.target) &&
          !e.ctrlKey &&
          !e.altKey &&
          !e.metaKey) ||
          ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"))
      ) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("library:capture", showCapture);
    window.addEventListener("library:search", showSearch);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("library:capture", showCapture);
      window.removeEventListener("library:search", showSearch);
      window.removeEventListener("keydown", key);
    };
  }, []);
  return (
    <>
      <dialog
        className="desk-dialog"
        aria-label="随手记一笔"
        ref={capture}
        onClick={(e) => {
          if (e.target === capture.current) capture.current.close();
        }}
      >
        <Capture viewer={viewer} close={() => capture.current?.close()} />
      </dialog>
      <dialog
        ref={search}
        className="desk-dialog search-dialog"
        aria-label="搜索记录"
        onClose={() => setInitial(null)}
        onClick={(e) => {
          if (e.target === search.current) search.current.close();
        }}
      >
        {initial !== null && (
          <Finder initial={initial} close={() => search.current?.close()} />
        )}
      </dialog>
    </>
  );
}
