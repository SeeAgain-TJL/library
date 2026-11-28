"use client";
import { useState } from "react";
export type UploadResult = { id: string; url: string; mimeType: string };

export async function uploadFile(
  file: File,
  kind: "avatar" | "cover" | "content",
  noteId?: string,
): Promise<UploadResult> {
  const form = new FormData();
  form.set("file", file);
  form.set("kind", kind);
  if (noteId) form.set("noteId", noteId);
  const response = await fetch("/api/uploads", { method: "POST", body: form });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "上传失败");
  return result as UploadResult;
}

export default function Upload({
  kind,
  noteId,
  onDone,
  compact = false,
}: {
  kind: "avatar" | "cover" | "content";
  noteId?: string;
  onDone: (value: UploadResult) => void;
  compact?: boolean;
}) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const label =
    kind === "avatar"
      ? "上传公开头像"
      : kind === "cover"
        ? "上传封面图片"
        : compact
          ? "插入图片"
          : "插入图片、视频或 PDF";
  return (
    <div className={`upload${compact ? " upload-compact" : ""}`}>
      <label>
        {compact && <span className="upload-icon" aria-hidden="true">＋</span>}
        <span>{label}</span>
        <input
          aria-label={kind === "content" ? "选择笔记附件" : "选择图片"}
          disabled={busy}
          type="file"
          accept={
            "image/png,image/jpeg,image/webp,image/gif,image/avif" +
            (kind === "content" ? ",video/mp4,video/webm,application/pdf" : "")
          }
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setBusy(true);
            setStatus("上传中…");
            try {
              onDone(await uploadFile(file, kind, noteId));
              setStatus("已上传");
            } catch (error) {
              setStatus(error instanceof Error ? error.message : "上传失败");
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      <small role="status">{status}</small>
    </div>
  );
}