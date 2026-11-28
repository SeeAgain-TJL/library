"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { Code2, Eye, Pencil, Save } from "lucide-react";
import { writeNote, publishNote } from "@/app/library/_actions/notes";
import { preview } from "@/app/library/_actions/preview";
import Upload, { uploadFile } from "@/components/ui/Upload";
import type { NoteForEdit } from "@/lib/dal/notes";
import { editPath } from "@/lib/routes";

export default function NoteEditor({ data }: { data: NoteForEdit }) {
  const { note, book } = data;
  const chapterTitle =
    data.chapters.find((item) => item.id === note.chapterId)?.title ?? "未分类章节";
  const router = useRouter();
  const [draft, setDraft] = useState({ title: note.title, content: note.content });
  const [status, setStatus] = useState(note.status);
  const [message, say] = useState("已同步");
  const [view, setView] = useState<ReactNode>(null);
  const [busy, lock] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const selection = useRef({ start: note.content.length, end: note.content.length });
  const current = useRef(draft);
  const saved = useRef(draft);
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));
  const composing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      const snapshot = current.current;
      if (saved.current === snapshot) return true;
      say("保存中…");
      try {
        const result = await writeNote(note.id, snapshot);
        if (!result.ok) {
          say(result.error);
          return false;
        }
        saved.current = snapshot;
        say(current.current === snapshot ? "已同步" : "待保存");
        return true;
      } catch {
        say("保存失败，请手动重试");
        return false;
      }
    });
    return chain.current;
  }, [note.id]);

  function schedule() {
    if (timer.current) clearTimeout(timer.current);
    if (!composing.current)
      timer.current = setTimeout(() => void flush(), 850);
  }

  function change(patch: Partial<typeof draft>) {
    const next = { ...current.current, ...patch };
    current.current = next;
    setDraft(next);
    say("待保存");
    schedule();
  }

  function rememberSelection() {
    const field = editor.current;
    if (field)
      selection.current = {
        start: field.selectionStart,
        end: field.selectionEnd,
      };
  }

  function insertAtCursor(text: string, cursorOffset = text.length) {
    const field = editor.current;
    const start = field?.selectionStart ?? selection.current.start;
    const end = field?.selectionEnd ?? selection.current.end;
    const content = current.current.content;
    const next = content.slice(0, start) + text + content.slice(end);
    const cursor = start + cursorOffset;
    selection.current = { start: cursor, end: cursor };
    setView(null);
    change({ content: next });
    requestAnimationFrame(() => {
      if (!editor.current) return;
      editor.current.focus();
      editor.current.setSelectionRange(cursor, cursor);
    });
  }

  function insertMedia(result: { url: string; mimeType: string }) {
    const markdown =
      result.mimeType === "application/pdf"
        ? `[下载附件](${result.url})`
        : result.mimeType.startsWith("video/")
          ? `![视频片段](${result.url})`
          : `![笔记插图](${result.url})`;
    insertAtCursor(`\n\n${markdown}\n\n`);
  }

  async function uploadImages(files: FileList | File[]) {
    const images = Array.from(files).filter((file) => file.type.startsWith("image/"));
    if (!images.length) {
      say("请粘贴或拖入图片文件");
      return;
    }
    if (uploading) {
      say("图片仍在上传，请稍后再试");
      return;
    }
    setUploading(true);
    say(images.length > 1 ? `正在上传 ${images.length} 张图片…` : "正在上传图片…");
    try {
      for (const [index, file] of images.entries()) {
        const namedFile = file.name
          ? file
          : new File([file], `pasted-image-${Date.now() + index}.png`, {
              type: file.type || "image/png",
            });
        const result = await uploadFile(namedFile, "content", note.id);
        insertMedia(result);
      }
      say("图片已插入，正在保存…");
    } catch (error) {
      say(error instanceof Error ? error.message : "图片上传失败，请重试");
    } finally {
      setUploading(false);
    }
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const images = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);
    if (!images.length) return;
    event.preventDefault();
    rememberSelection();
    void uploadImages(images);
  }

  function onDrop(event: DragEvent<HTMLTextAreaElement>) {
    const files = event.dataTransfer.files;
    if (!files.length) return;
    event.preventDefault();
    setDragging(false);
    rememberSelection();
    void uploadImages(files);
  }

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (saved.current !== current.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const click = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (
        anchor &&
        saved.current !== current.current &&
        !confirm("有尚未保存的修改，仍要离开吗？")
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", click, true);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function task(fn: () => Promise<void>) {
    lock(true);
    try {
      await fn();
    } catch {
      say("操作失败，请重试");
    } finally {
      lock(false);
    }
  }

  return (
    <main className="note-desk">
      <div className="note-desk-topline">
        <button
          type="button"
          className="back textbtn"
          onClick={() =>
            task(async () => {
              if (await flush()) {
                router.push(editPath(book.id));
                router.refresh();
              }
            })
          }
        >
          ← 返回《{book.title}》
        </button>
        <span className="note-save-status" role="status" aria-live="polite">
          {message}
        </span>
      </div>

      <header className="note-desk-heading">
        <p className="eyebrow">{book.title}　/　{chapterTitle}</p>
        <p className="note-status-line">
          {status === "draft" ? "草稿" : "已发布"} · {book.visibility === "private" ? "仅自己可见" : "公开书籍"}
        </p>
      </header>

      <fieldset
        className="form note-editor-form"
        disabled={busy}
        onCompositionStart={() => {
          composing.current = true;
          if (timer.current) clearTimeout(timer.current);
        }}
        onCompositionEnd={() => {
          composing.current = false;
          schedule();
        }}
      >
        <section className="note-sheet" aria-label="笔记内容">
          <label className="note-title-field">
            <span>笔记标题</span>
            <input
              value={draft.title}
              maxLength={120}
              placeholder="给这页一个标题"
              onChange={(event) => change({ title: event.target.value })}
            />
          </label>

          <div className="note-editor-toolbar" role="toolbar" aria-label="Markdown 编辑工具">
            <div className="note-toolbar-group">
              <button
                type="button"
                title="插入代码块"
                aria-label="插入代码块"
                disabled={uploading}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  const field = editor.current;
                  const start = field?.selectionStart ?? selection.current.start;
                  const end = field?.selectionEnd ?? selection.current.end;
                  const selected = current.current.content.slice(start, end);
                  const code = selected || "// 在这里写代码";
                  const insertion = `\n\n\`\`\`ts\n${code}\n\`\`\`\n\n`;
                  insertAtCursor(insertion, insertion.indexOf(code) + code.length);
                }}
              >
                <Code2 aria-hidden="true" size={16} />
                <span>代码块</span>
              </button>
              <Upload
                kind="content"
                noteId={note.id}
                compact
                onDone={insertMedia}
              />
              <span className="note-paste-hint">也可以直接粘贴或拖入图片</span>
            </div>
            <div className="note-toolbar-group note-view-switch">
              {view ? (
                <button type="button" onClick={() => setView(null)}>
                  <Pencil aria-hidden="true" size={15} />继续编辑
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    task(async () => setView(await preview(current.current.content)))
                  }
                >
                  <Eye aria-hidden="true" size={16} />阅读预览
                </button>
              )}
            </div>
          </div>

          {view ? (
            <div className="note-preview prose" aria-label="笔记预览">
              {view}
            </div>
          ) : (
            <label className={`note-body-field${dragging ? " is-dragging" : ""}`}>
              <span className="sr-only">正文</span>
              <textarea
                ref={editor}
                className="writing note-body"
                maxLength={200000}
                value={draft.content}
                placeholder="写笔记，或粘贴截图…"
                onChange={(event) => {
                  selection.current = {
                    start: event.currentTarget.selectionStart,
                    end: event.currentTarget.selectionEnd,
                  };
                  change({ content: event.target.value });
                }}
                onSelect={rememberSelection}
                onClick={rememberSelection}
                onKeyUp={rememberSelection}
                onBlur={rememberSelection}
                onPaste={onPaste}
                onDragEnter={(event) => {
                  if (event.dataTransfer.types.includes("Files")) {
                    event.preventDefault();
                    setDragging(true);
                  }
                }}
                onDragOver={(event) => {
                  if (event.dataTransfer.types.includes("Files")) event.preventDefault();
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                aria-label="正文"
              />
              {dragging && <span className="note-drop-hint">松开鼠标，将图片放入笔记</span>}
            </label>
          )}

          <div className="note-sheet-foot">
            <span>Markdown · 自动保存</span>
            <span>{draft.content.length.toLocaleString()} 字符</span>
          </div>
        </section>

        <footer className="note-editor-actions">
          <button
            type="button"
            className="btn note-save-button"
            onClick={() => task(async () => void (await flush()))}
          >
            <Save aria-hidden="true" size={16} />立即保存
          </button>
          <button
            type="button"
            className="note-publish-button"
            onClick={() =>
              task(async () => {
                if (!(await flush())) return;
                const next = status === "draft" ? "published" : "draft";
                const result = await publishNote(note.id, next);
                if (result.ok) {
                  setStatus(next);
                  say(next === "published" ? "已发布" : "已撤回为草稿");
                } else say(result.error);
              })
            }
          >
            {status === "draft" ? "发布笔记 ↗" : "撤回为草稿"}
          </button>
        </footer>
      </fieldset>
    </main>
  );
}