"use client";
import { useRef, useState, type FormEvent } from "react";
import { BookmarkPlus, Check, Pencil } from "lucide-react";
import { saveClipping } from "@/app/library/_actions/clippings";
import { DeleteEntry } from "@/components/ui/DeleteEntry";
import { createId } from "@/lib/utils/id";
type Entry = { body: string; source: string };

export function ClippingForm({
  initial,
  id,
  onClose,
}: {
  initial?: Entry;
  id?: string;
  onClose?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const requestId = useRef<string | null>(null);
  const submitting = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      requestId.current ??= id ?? createId();
      const result = await saveClipping(requestId.current, values, Boolean(id));
      if (!result.ok) {
        requestId.current = null;
        setMessage(result.error);
        return;
      }
      if (onClose) {
        onClose();
        return;
      }
      for (const control of [
        form.elements.namedItem("body"),
        form.elements.namedItem("source"),
      ]) {
        if (
          control instanceof HTMLTextAreaElement ||
          control instanceof HTMLInputElement
        )
          control.value = "";
      }
      requestId.current = null;
      setMessage("已存入摘抄本");
    } catch {
      setMessage("保存失败，句子还在这里，可以重试。");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      className="clipping-form"
      onSubmit={submit}
      onChange={() => setMessage("")}
    >
      <label>
        句子
        <textarea
          name="body"
          defaultValue={initial?.body}
          required
          maxLength={4000}
          rows={3}
          readOnly={busy}
          placeholder="写下或粘贴原句"
        />
      </label>
      <label>
        出处 <small>选填</small>
        <input
          name="source"
          defaultValue={initial?.source}
          maxLength={240}
          readOnly={busy}
          placeholder="作者、书名或链接"
        />
      </label>
      <div className="clipping-controls">
        <span role="status">{message}</span>
        {onClose && (
          <button type="button" onClick={onClose} disabled={busy}>
            取消
          </button>
        )}
        <button className="clipping-save" disabled={busy}>
          {id ? <Check size={17} /> : <BookmarkPlus size={17} />}{" "}
          {busy ? "保存中…" : id ? "保存修改" : "存下这句"}
        </button>
      </div>
    </form>
  );
}

export function ClippingCard({
  entry,
  date,
}: {
  entry: Entry & { id: string };
  date: string;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="clipping-card">
      {editing ? (
        <ClippingForm
          initial={entry}
          id={entry.id}
          onClose={() => setEditing(false)}
        />
      ) : (
        <>
          <blockquote>{entry.body}</blockquote>
          {entry.source && <cite>{entry.source}</cite>}
          <footer>
            <span>{date}</span>
            <button
              type="button"
              aria-label="编辑摘抄"
              onClick={() => setEditing(true)}
            >
              <Pencil size={15} />
              编辑
            </button>
            <DeleteEntry kind="clipping" id={entry.id} title={entry.body} />
          </footer>
        </>
      )}
    </li>
  );
}
