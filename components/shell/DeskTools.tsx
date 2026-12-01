"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  Quote,
  Search,
  X,
} from "lucide-react";
import { Capture } from "@/components/capture/Capture";
import { isTyping, openSearch, type CaptureTab } from "@/lib/client/bus";
import type { SearchItem } from "@/app/api/search/route";

function Finder({
  initial,
  viewer,
  close,
}: {
  initial: string;
  viewer: string | null;
  close: () => void;
}) {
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
    <section className="finder">
      <header>
        <h2>翻找记录</h2>
        <button
          type="button"
          className="tool-x"
          onClick={close}
          aria-label="关闭搜索"
        >
          <X size={18} />
        </button>
      </header>
      <label className="find-field">
        <Search size={20} />
        <input
          autoFocus
          type="search"
          aria-label="搜索书籍与笔记"
          value={query}
          maxLength={100}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={viewer ? "搜索笔记、书名、摘句…" : "搜索公开的笔记和书…"}
        />
      </label>
      <div role="status" className="finder-status">
        {!term
          ? viewer
            ? "我的书房与公共馆藏"
            : "公共馆藏"
          : !ready
            ? "正在翻找…"
            : ready.error ||
              (ready.items.length
                ? `${ready.items.length} 条匹配`
                : `没有找到“${term}”`)}
      </div>
      {ready && (
        <ul>
          {ready.items.map((item) => {
            const Icon =
              item.kind === "note"
                ? FileText
                : item.kind === "book"
                  ? BookOpen
                  : Quote;
            return (
              <li key={item.href}>
                <Link href={item.href} onClick={close}>
                  <Icon size={19} />
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <em>{item.mine ? "我的" : "公开"}</em>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {!term && (
        <Link
          href={viewer ? "/library" : "/#catalogue"}
          onClick={close}
          className="finder-jump"
        >
          {viewer ? "打开我的书房" : "浏览公共馆藏"}
          <ArrowUpRight size={15} />
        </Link>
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
        className="desk-dialog"
        aria-label="搜索记录"
        onClose={() => setInitial(null)}
        onClick={(e) => {
          if (e.target === search.current) search.current.close();
        }}
      >
        {initial !== null && (
          <Finder
            initial={initial}
            viewer={viewer}
            close={() => search.current?.close()}
          />
        )}
      </dialog>
    </>
  );
}
