"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ImagePlus } from "lucide-react";
import { storeBook } from "@/app/library/_actions/books";
import type { BookSummary } from "@/lib/dal/books";
import { Cover } from "./Cover";
import { uploadFile } from "@/components/ui/Upload";
import { editPath } from "@/lib/routes";
import {
  jacketGroups,
  landscapeNames,
  naturalJacket,
  type Landscape,
} from "@/lib/landscapes";

export default function BookForm({
  book,
  initialStyle = "alps",
}: {
  book?: BookSummary;
  initialStyle?: Landscape;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(book?.title ?? ""),
    [style, setChoice] = useState<Landscape>(
      book ? naturalJacket(book.coverStyle, book.title) : initialStyle,
    );
  const [group, setGroup] = useState(() =>
    jacketGroups.findIndex((g) => g.keys.some((key) => key === style)),
  );
  const [cover, setCover] = useState(book?.coverUrl ?? null),
    [asset, setAsset] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState<"save" | "upload" | null>(null),
    [msg, setMsg] = useState("");

  const color = book?.color ?? "#305653";
  return (
    <div className="book-composer">
      <div className="proof">
        <Cover
          book={{
            title: title.trim() || "未题名",
            color,
            coverStyle: style,
            coverUrl: cover,
          }}
        />
      </div>
      <form
        className="folio-form book-fields"
        onChange={() => setMsg("")}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const f = new FormData(e.currentTarget);
          setBusy("save");
          setMsg("");
          let leaving = false;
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
              if (!book) {
                router.replace(editPath(r.data));
                leaving = true;
              } else router.refresh();
            }
          } catch {
            setMsg("保存失败，请重试");
          } finally {
            if (!leaving) setBusy(null);
          }
        }}
      >
        <label>
          书名
          <input
            required
            maxLength={80}
            readOnly={busy === "save"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="给这本书起个名字"
          />
        </label>
        <fieldset className="jacket-picker" disabled={!!busy}>
          <legend>封面</legend>
          <div className="jacket-filters" role="group" aria-label="封面分类">
            {jacketGroups.map(({ name }, i) => (
              <button
                type="button"
                key={name}
                aria-pressed={group === i}
                onClick={() => setGroup(i)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="jacket-options" key={group}>
            {jacketGroups[group].keys.map((key, i) => (
              <button
                type="button"
                key={key}
                aria-label={landscapeNames[key]}
                title={landscapeNames[key]}
                aria-pressed={!cover && key === style}
                style={{
                  backgroundImage: `url(/art/landscapes/sheet-${group}.webp)`,
                  backgroundPosition: `${(i % 6) * 20}% ${i < 6 ? 0 : 100}%`,
                }}
                onClick={() => {
                  setChoice(key);
                  setCover(null);
                  setAsset(null);
                  setMsg("");
                }}
              >
                {!cover && key === style && <Check size={18} />}
              </button>
            ))}
          </div>
          <div className="jacket-source">
            <label>
              <ImagePlus size={16} />
              {busy === "upload" ? "上传中…" : "上传封面图片"}
              <input
                aria-label="选择图片"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                onChange={async (event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (!file) return;
                  setBusy("upload");
                  try {
                    const data = await uploadFile(file, "cover");
                    setCover(data.url);
                    setAsset(data.id);
                    setMsg("");
                  } catch (error) {
                    setMsg(error instanceof Error ? error.message : "上传失败");
                  } finally {
                    setBusy(null);
                  }
                }}
              />
            </label>
          </div>
        </fieldset>
        <label>
          可见范围
          <select
            name="visibility"
            disabled={busy === "save"}
            defaultValue={book?.visibility ?? "private"}
          >
            <option value="private">仅自己可见</option>
            <option value="public">公开展示已发布笔记</option>
          </select>
        </label>
        <details
          className="book-options"
          onInvalidCapture={(e) => {
            e.currentTarget.open = true;
          }}
        >
          <summary>
            简介与自定义链接
            <ChevronDown size={16} />
          </summary>
          <label>
            内容简介
            <textarea
              name="description"
              readOnly={busy === "save"}
              defaultValue={book?.description}
              maxLength={500}
              rows={3}
            />
          </label>
          <label>
            书籍链接名
            <input
              name="slug"
              readOnly={busy === "save"}
              placeholder="留空自动生成"
              defaultValue={book?.slug}
              maxLength={60}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
            />
          </label>
        </details>
        <div className="form-end">
          <span role="status">{msg}</span>
          <button className="folio-btn" disabled={!!busy}>
            {busy === "save" ? "正在保存…" : book ? "保存装帧" : "创建书籍"}
          </button>
        </div>
      </form>
    </div>
  );
}
