"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Feather,
  Plus,
  Pencil,
  X,
} from "lucide-react";
import type { BookDetail } from "@/lib/dal/books";
import type { ActionResult } from "@/lib/actions/result";
import {
  addChapter,
  retitleChapter,
  shiftChapter,
} from "@/app/library/_actions/chapters";
import { addFirstNote, addNote } from "@/app/library/_actions/notes";
import { editNotePath } from "@/lib/routes";
import { DeleteEntry } from "@/components/ui/DeleteEntry";

export default function ContentsManager({
  detail: { book, chapters },
}: {
  detail: BookDetail;
}) {
  const router = useRouter();
  const [msg, set] = useState(""),
    [busy, lock] = useState(false),
    [editing, rename] = useState("");
  async function run<T>(
    op: () => Promise<ActionResult<T>>,
    done?: (data: T) => void,
  ) {
    if (busy) return;
    lock(true);
    set("");
    try {
      const r = await op();
      if (r.ok) {
        done?.(r.data);
        router.refresh();
      } else set(r.error);
    } catch {
      set("操作失败，请重试");
    } finally {
      lock(false);
    }
  }
  function write(chapter?: string) {
    void run(
      async () => {
        if (chapter) return addNote(chapter);
        return addFirstNote(book.id);
      },
      (id) => router.push(editNotePath(book.id, id)),
    );
  }
  return (
    <section className="book-contents" id="contents">
      <div className="contents-heading">
        <h2>章节目录</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            void run(
              () =>
                addChapter(book.id, String(new FormData(form).get("title"))),
              () => form.reset(),
            );
          }}
        >
          <input
            name="title"
            aria-label="新章节名"
            placeholder="章节名称"
            required
            maxLength={80}
          />
          <button
            className="folio-icon"
            aria-label="新增章节"
            title="新增章节"
            disabled={busy}
          >
            <Plus size={18} />
          </button>
        </form>
      </div>
      {!chapters.length && (
        <button className="folio-btn" disabled={busy} onClick={() => write()}>
          <Feather size={16} />
          写第一篇笔记
        </button>
      )}
      {chapters.map((c, i) => (
        <section key={c.id} className="chapter-section">
          <header>
            {editing === c.id ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = String(
                    new FormData(e.currentTarget).get("title"),
                  );
                  void run(
                    () => retitleChapter(c.id, name),
                    () => rename(""),
                  );
                }}
              >
                <input
                  aria-label="章节新名称"
                  name="title"
                  required
                  maxLength={80}
                  defaultValue={c.title}
                  autoFocus
                  onKeyDown={(event) => {
                    if (event.key === "Escape") rename("");
                  }}
                />
                <button
                  className="folio-icon"
                  aria-label="确认改名"
                  disabled={busy}
                >
                  <Check size={16} />
                </button>
                <button
                  type="button"
                  className="folio-icon"
                  aria-label="取消改名"
                  onClick={() => rename("")}
                >
                  <X size={16} />
                </button>
              </form>
            ) : (
              <>
                <h3>{c.title}</h3>
                <button
                  className="folio-icon"
                  title="改名"
                  aria-label="改名"
                  onClick={() => rename(c.id)}
                >
                  <Pencil size={15} />
                </button>
              </>
            )}
            {chapters.length > 1 && (
              <>
                <button
                  className="folio-icon"
                  title="上移"
                  aria-label="上移"
                  disabled={!i || busy}
                  onClick={() => run(() => shiftChapter(c.id, "up"))}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  className="folio-icon"
                  title="下移"
                  aria-label="下移"
                  disabled={i === chapters.length - 1 || busy}
                  onClick={() => run(() => shiftChapter(c.id, "down"))}
                >
                  <ArrowDown size={16} />
                </button>
              </>
            )}
            <DeleteEntry id={c.id} kind="chapter" title={c.title} />
            <button
              className="folio-btn"
              disabled={busy}
              onClick={() => write(c.id)}
            >
              <Feather size={15} />
              写笔记
            </button>
          </header>
          {c.notes.map((n) => (
            <div key={n.id} className="chapter-note">
              <Link href={editNotePath(book.id, n.id)}>
                {n.title}
                <small>{n.status === "draft" ? "草稿" : "已发布"}</small>
              </Link>
              <DeleteEntry kind="note" id={n.id} title={n.title} />
            </div>
          ))}
        </section>
      ))}
      <p role="status">{msg}</p>
    </section>
  );
}
