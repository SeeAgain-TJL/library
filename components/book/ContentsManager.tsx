"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { BookDetail } from "@/lib/dal/books";
import type { ActionResult } from "@/lib/actions/result";
import {
  addChapter,
  retitleChapter,
  shiftChapter,
  removeChapter,
} from "@/app/library/_actions/chapters";
import { addNote, removeNote } from "@/app/library/_actions/notes";
import { editNotePath } from "@/lib/routes";
export default function ContentsManager({
  detail: { book, chapters },
}: {
  detail: BookDetail;
}) {
  const router = useRouter(),
    [msg, set] = useState(""),
    [busy, lock] = useState(false);
  async function run<T>(
    op: () => Promise<ActionResult<T>>,
    done?: (d: T) => void,
  ) {
    if (busy) return;
    lock(true);
    try {
      const r = await op();
      if (r.ok) {
        set("已保存");
        done?.(r.data);
        router.refresh();
      } else set(r.error);
    } catch {
      set("操作失败，请重试");
    } finally {
      lock(false);
    }
  }
  return (
    <section id="contents">
      <h2>
        章节目录 <i>Contents</i>
      </h2>
      <fieldset disabled={busy}>
        <form
          className="inline"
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
            placeholder="输入新章节名"
            required
            maxLength={80}
          />
          <button className="btn">＋ 新增章节</button>
        </form>
        {!chapters.length && (
          <p className="empty">先添加一个章节，再写下第一篇笔记。</p>
        )}
        {chapters.map((c, i) => (
          <section className="chapter" key={c.id}>
            <small className="eyebrow">
              CHAPTER {String(i + 1).padStart(2, "0")}
            </small>
            <h3>{c.title}</h3>
            <div className="tools">
              <button
                onClick={() => {
                  const t = prompt("章节新名称", c.title);
                  if (t) void run(() => retitleChapter(c.id, t));
                }}
              >
                改名
              </button>
              <button
                disabled={!i}
                onClick={() => run(() => shiftChapter(c.id, "up"))}
              >
                上移
              </button>
              <button
                disabled={i === chapters.length - 1}
                onClick={() => run(() => shiftChapter(c.id, "down"))}
              >
                下移
              </button>
              <button
                onClick={() => {
                  if (confirm("删除本章及其所有笔记？"))
                    void run(() => removeChapter(c.id));
                }}
              >
                删除章节
              </button>
              <button
                onClick={() =>
                  run(
                    () => addNote(c.id),
                    (id) => router.push(editNotePath(book.id, id)),
                  )
                }
              >
                ＋ 写笔记
              </button>
            </div>
            {c.notes.map((n) => (
              <div className="line" key={n.id}>
                <Link href={editNotePath(book.id, n.id)}>
                  {n.title} ↗　
                  <small>{n.status === "draft" ? "草稿" : "已发布"}</small>
                </Link>
                <button
                  className="textbtn"
                  onClick={() => {
                    if (confirm("永久删除此笔记？"))
                      void run(() => removeNote(n.id));
                  }}
                >
                  删除
                </button>
              </div>
            ))}
          </section>
        ))}
      </fieldset>
      <p role="status">{msg}</p>
    </section>
  );
}
