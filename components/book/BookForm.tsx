"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { storeBook, removeBook } from "@/app/library/_actions/books";
import type { BookSummary } from "@/lib/dal/books";
import { Cover } from "./Cover";
import Upload from "@/components/ui/Upload";
import { editPath } from "@/lib/routes";
export default function BookForm({ book }: { book?: BookSummary }) {
  const router = useRouter(),
    [title, setTitle] = useState(book?.title ?? ""),
    [color, setColor] = useState(book?.color ?? "#345440"),
    [style, setStyle] = useState<BookSummary["coverStyle"]>(
      book?.coverStyle ?? "classic",
    ),
    [cover, setCover] = useState(book?.coverUrl ?? null),
    [asset, setAsset] = useState<string | null | undefined>(undefined),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="binding">
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setBusy(true);
          try {
            const r = await storeBook(book?.id ?? null, {
              title,
              description: f.get("description"),
              color,
              coverStyle: style,
              coverAssetId: asset,
              visibility: f.get("visibility"),
              slug: f.get("slug") || undefined,
            });
            if (!r.ok) setMsg(r.error);
            else {
              setMsg("书籍已保存");
              if (!book) router.push(editPath(r.data));
              router.refresh();
            }
          } catch {
            setMsg("保存失败，请重试");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          书名
          <input
            required
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="为新书题名"
          />
        </label>
        <label>
          内容简介
          <textarea
            name="description"
            defaultValue={book?.description}
            maxLength={500}
            rows={3}
          />
        </label>
        <div className="pair">
          <label>
            装帧图案
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value as typeof style)}
            >
              <option value="classic">植物标本</option>
              <option value="geometric">星轨</option>
              <option value="minimal">潮汐</option>
              <option value="arcade">拱廊</option>
              <option value="weave">经纬</option>
              <option value="folio">纸标</option>
              {style === "image" && <option value="image">自定义</option>}
            </select>
          </label>
          <label>
            封面颜色
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </label>
        </div>
        <Upload
          kind="cover"
          onDone={(d) => {
            setCover(d.url);
            setAsset(d.id);
          }}
        />
        {cover && (
          <button
            type="button"
            className="textbtn"
            onClick={() => {
              setCover(null);
              setAsset(null);
            }}
          >
            移除封面图片
          </button>
        )}
        <label>
          可见范围
          <select
            name="visibility"
            defaultValue={book?.visibility ?? "private"}
          >
            <option value="private">私有 · 仅自己可见</option>
            <option value="public">公开 · 展示已发布笔记</option>
          </select>
        </label>
        <label>
          书籍链接名 <small>可选，留空自动生成</small>
          <input
            name="slug"
            defaultValue={book?.slug}
            maxLength={60}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
          />
        </label>
        <button className="btn" disabled={busy}>
          {book ? "保存装帧" : "创建书籍"}
        </button>
        <small role="status">{msg}</small>
        {book && (
          <button
            className="danger textbtn"
            disabled={busy}
            type="button"
            onClick={async () => {
              if (!confirm("永久删除整本书及全部笔记？")) return;
              setBusy(true);
              try {
                const r = await removeBook(book.id);
                if (r.ok) {
                  router.replace("/library");
                  router.refresh();
                } else setMsg(r.error);
              } catch {
                setMsg("删除失败");
              } finally {
                setBusy(false);
              }
            }}
          >
            删除整本书
          </button>
        )}
      </form>
      <div className="proof">
        <p className="eyebrow">封面预览</p>
        <Cover
          book={{
            title: title || "未题名",
            color,
            coverStyle: style,
            coverUrl: cover,
          }}
        />
      </div>
    </div>
  );
}
