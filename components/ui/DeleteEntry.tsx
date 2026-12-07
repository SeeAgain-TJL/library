"use client";
import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { removeBook } from "@/app/library/_actions/books";
import { removeNote } from "@/app/library/_actions/notes";
import { removeClipping } from "@/app/library/_actions/clippings";

const entries = {
  book: {
    name: "书籍",
    remove: removeBook,
    detail: "这本书的章节、笔记和附件也会一并永久删除。",
  },
  note: { name: "笔记", remove: removeNote, detail: "这篇笔记将永久删除。" },
  clipping: {
    name: "摘句",
    remove: removeClipping,
    detail: "这条摘句和出处将永久删除。",
  },
};

export function DeleteEntry({
  kind,
  id,
  title,
}: {
  kind: keyof typeof entries;
  id: string;
  title: string;
}) {
  const entry = entries[kind];
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = useRef(false);
  const heading = useId();
  const description = useId();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirmDelete() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const result = await entry.remove(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      dialog.current?.close();
      router.refresh();
    } catch {
      setError("删除失败，请重试。");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="delete-entry"
        aria-label={`删除${entry.name}`}
        aria-haspopup="dialog"
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >
        <Trash2 size={15} aria-hidden="true" />
        删除
      </button>
      <dialog
        className="delete-dialog"
        aria-labelledby={heading}
        aria-describedby={description}
        ref={dialog}
        onCancel={(event) => {
          if (locked.current) event.preventDefault();
        }}
      >
        <h3 id={heading}>删除{entry.name}？</h3>
        <p className="delete-title">{title}</p>
        <p id={description}>{entry.detail}</p>
        {error && <p role="alert">{error}</p>}
        <div className="delete-options">
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            取消
          </button>
          <button type="button" disabled={busy} onClick={confirmDelete}>
            {busy ? "删除中…" : "确认删除"}
          </button>
        </div>
      </dialog>
    </>
  );
}
