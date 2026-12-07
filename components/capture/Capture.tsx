"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Code2,
  ImagePlus,
  LockKeyhole,
  NotebookPen,
  Quote,
  Send,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { startQuickNote } from "@/app/library/_actions/notes";
import { openCaptureDraft, saveCapture } from "@/app/library/_actions/capture";
import { saveClipping } from "@/app/library/_actions/clippings";
import { uploadFile } from "@/components/ui/Upload";
import { createId } from "@/lib/utils/id";
import { celebrate, type CaptureTab } from "@/lib/client/bus";
import { Mascot } from "@/components/ui/Mascot";

type Draft = { note: string; clip: string; source: string; tab: CaptureTab };
const empty: Draft = { note: "", clip: "", source: "", tab: "note" };
const handoff = "desk:guest:";
export function Capture({
  viewer,
  inline = false,
  close,
}: {
  viewer: string | null;
  inline?: boolean;
  close?: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(empty);
  const [busy, setBusy] = useState<"save" | "upload" | null>(null);
  const [message, say] = useState("");
  const [saved, setSaved] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const requests = useRef({ note: "", clip: "" }),
    lock = useRef(false);
  const router = useRouter(),
    tab = draft.tab,
    note = tab === "note";
  function change(field: keyof Draft, value: string) {
    setDraft((d) => ({ ...d, [field]: value }));
    say("");
    setSaved("");
  }
  useEffect(() => {
    const focus = (event: Event) => {
      if (
        !editor.current?.isConnected ||
        !editor.current.getClientRects().length ||
        lock.current
      )
        return;
      const mode = (event as CustomEvent<CaptureTab>).detail;
      if (mode) setDraft((d) => ({ ...d, tab: mode }));
      editor.current.focus();
    };
    window.addEventListener("desk:focus", focus);
    return () => window.removeEventListener("desk:focus", focus);
  }, []);
  useEffect(() => {
    if (!viewer) return;
    const timer = window.setTimeout(() => {
      const url = new URL(location.href),
        token = url.searchParams.get("capture");
      if (!token || !/^[A-Za-z0-9]{16}$/.test(token)) return;
      try {
        const value = sessionStorage.getItem(handoff + token);
        if (value) {
          const data = JSON.parse(value);
          if (
            typeof data.note === "string" &&
            typeof data.clip === "string" &&
            typeof data.source === "string" &&
            ["note", "clip"].includes(data.tab)
          ) {
            setDraft(data);
            if (!inline) editor.current?.closest("dialog")?.showModal();
          }
          sessionStorage.removeItem(handoff + token);
          editor.current?.focus();
        }
      } catch {
        say("无法从此浏览器接回记录纸。");
      } finally {
        url.searchParams.delete("capture");
        history.replaceState(history.state, "", url);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [inline, viewer]);
  function login() {
    const token = createId();
    try {
      sessionStorage.setItem(handoff + token, JSON.stringify(draft));
    } catch {
      say("浏览器暂时无法保留输入，复制文字后再登录。");
      return;
    }
    close?.();
    router.push("/login?next=" + encodeURIComponent("/?capture=" + token));
  }
  function requestId(mode: CaptureTab) {
    return (requests.current[mode] ||=
      (mode === "note" ? "qc_" : "") + createId());
  }
  function insert(text: string, offset: number) {
    const input = editor.current!;
    const start = input.selectionStart,
      end = input.selectionEnd;
    change("note", input.value.slice(0, start) + text + input.value.slice(end));
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + offset, start + offset);
    });
  }
  async function attach(file: File) {
    if (!viewer) {
      say("请先登录再贴图，已输入的文字会带过去。");
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy("upload");
    say("");
    try {
      const result = await openCaptureDraft(requestId("note"), viewer);
      if (!result.ok) throw Error(result.error);
      const media = await uploadFile(file, "content", result.data.noteId);
      const text = `![图片](${media.url})`;
      insert(text, text.length);
    } catch (e) {
      say(e instanceof Error ? e.message : "图片上传失败，请重试。");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }
  async function save(expand = false) {
    if (lock.current) return;
    if (!viewer) {
      login();
      return;
    }
    if (!draft[tab].trim()) {
      editor.current?.focus();
      return;
    }
    lock.current = true;
    setBusy("save");
    say("");
    try {
      let href = "/library/clippings";
      if (note) {
        const result = await saveCapture(requestId("note"), draft.note, viewer);
        if (!result.ok) throw Error(result.error);
        href = result.data.href;
      } else {
        const form = new FormData();
        form.set("body", draft.clip);
        form.set("source", draft.source);
        const id = requestId("clip");
        const result = await saveClipping(id, form, false, viewer);
        if (!result.ok) throw Error(result.error);
        href += `?entry=${id}`;
      }
      requests.current[tab] = "";
      setDraft((d) => ({ ...d, [tab]: "", source: note ? d.source : "" }));
      setSaved(href);
      say(note ? "已存入随手记" : "已存入摘抄本");
      celebrate("收好啦！");
      if (expand && note) {
        close?.();
        router.push(href);
      } else router.refresh();
    } catch (e) {
      say(
        e instanceof Error ? e.message : "暂时没能保存，文字还在，可再试一次。",
      );
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }
  return (
    <section
      className="capture-paper"
      data-inline={inline || undefined}
      aria-label="随手记录"
    >
      {!inline && (
        <header className="paper-head">
          <div>
            <h2>随手记一笔</h2>
            <span>
              <LockKeyhole size={12} />
              仅自己可见
            </span>
          </div>
          <Mascot size={61} mood={saved ? "happy" : "idle"} />
          {close && (
            <button
              type="button"
              className="tool-x"
              onClick={close}
              aria-label="收起记录纸"
            >
              <X size={18} />
            </button>
          )}
        </header>
      )}
      <div className="mode-row">
        <div className="capture-tabs" role="group" aria-label="记录类型">
          {(
            [
              ["note", "笔记", NotebookPen],
              ["clip", "摘句", Quote],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              disabled={!!busy}
              aria-pressed={tab === key}
              onClick={() => {
                change("tab", key);
                editor.current?.focus();
              }}
            >
              {!inline && <Icon size={15} />}
              {inline && key === "note" ? "写笔记" : label}
            </button>
          ))}
        </div>
        {note && (
          <form
            action={startQuickNote}
            onSubmit={(e) => {
              if (draft.note.trim()) {
                e.preventDefault();
                void save(true);
              } else {
                close?.();
              }
            }}
          >
            <button disabled={!!busy} className="expand-note">
              完整编辑器
              <ArrowUpRight size={14} />
            </button>
          </form>
        )}
      </div>
      <textarea
        ref={editor}
        className="capture-lines"
        value={draft[tab]}
        readOnly={!!busy}
        aria-label={note ? "快记正文" : "摘句正文"}
        maxLength={note ? 200000 : 4000}
        placeholder={note ? "今天弄懂了什么？" : "把想留下的那句话，写在这里。"}
        onChange={(e) => change(tab, e.target.value)}
        onKeyDown={(e) => {
          if (
            (e.metaKey || e.ctrlKey) &&
            e.key === "Enter" &&
            !e.nativeEvent.isComposing
          ) {
            e.preventDefault();
            void save();
          }
        }}
        onPaste={(e) => {
          const file = Array.from(e.clipboardData.items)
            .find((item) => item.type.startsWith("image/"))
            ?.getAsFile();
          if (note && file) {
            e.preventDefault();
            void attach(file);
          }
        }}
      />
      {!note && (
        <input
          className="capture-source"
          aria-label="出处（选填）"
          placeholder="出处（选填）"
          value={draft.source}
          maxLength={240}
          readOnly={!!busy}
          onChange={(e) => change("source", e.target.value)}
        />
      )}
      <div className="paper-foot">
        <div className="paper-tools">
          {note ? (
            <>
              <button
                disabled={!!busy}
                type="button"
                onClick={() =>
                  viewer
                    ? picker.current?.click()
                    : say("登录后即可贴图，文字会保留。")
                }
              >
                <ImagePlus size={17} />
                贴图
              </button>
              <button
                disabled={!!busy}
                type="button"
                onClick={() => insert("\n```\n\n```\n", 5)}
              >
                <Code2 size={17} />
                代码
              </button>
              <input
                hidden
                type="file"
                ref={picker}
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void attach(file);
                }}
              />
            </>
          ) : (
            <Quote size={20} />
          )}
        </div>
        <button
          type="button"
          className="save-slip"
          onClick={() => void save()}
          disabled={!!busy || (!!viewer && !draft[tab].trim())}
        >
          {busy === "upload"
            ? "传图中…"
            : busy
              ? "保存中…"
              : viewer
                ? "存下来"
                : "登录保存"}
          <Send size={15} />
        </button>
      </div>
      {message && (
        <div className="paper-message" role="status">
          {saved && <Check size={14} />} {message}{" "}
          {saved && (
            <Link href={saved} onClick={close}>
              {note ? "继续编辑" : "查看摘句"}
              <ArrowUpRight size={13} />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
