import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  NotFoundError,
  ValidationError,
  listOtherAvatars,
  recordMediaAsset,
  resolveMediaLinks,
  setUserImage,
  deleteMediaRecord,
} from "@/lib/dal";
import { MEDIA_KINDS, type MediaKind } from "@/lib/db/schema/library";
import { env } from "@/lib/env";
import { mediaUrl } from "@/lib/media/url";
import { getStorage } from "@/lib/storage";
import { detectFileType } from "@/lib/storage/file-type";
import { buildStorageKey } from "@/lib/storage/keys";
import { idSchema } from "@/lib/validation";

function error(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

/** Route handlers don't get Server Actions' CSRF check, so require a same-origin request. */
function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  return origin === new URL(env.baseUrl).origin;
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return error(403, "请求来源无效");
  const user = await getCurrentUser();
  if (!user) return error(401, "请先登录");

  const declared = Number(req.headers.get("content-length") ?? "0");
  if (!Number.isSafeInteger(declared) || declared <= 0)
    return error(411, "请使用带长度的上传请求");
  if (declared > env.maxVideoBytes + 1024 * 1024) return error(413, "文件过大");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return error(400, "无效的上传请求");
  }

  const file = form.get("file");
  const kindRaw = String(form.get("kind") ?? "");
  if (!(file instanceof File) || file.size === 0)
    return error(400, "请选择文件");
  if (!(MEDIA_KINDS as readonly string[]).includes(kindRaw))
    return error(400, "无效的上传类型");
  const kind = kindRaw as MediaKind;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectFileType(bytes); // by content, never by name or client MIME
  if (!type)
    return error(
      415,
      "仅支持 JPG、PNG、WebP、GIF、AVIF 图片、MP4、WebM 视频或 PDF 附件",
    );
  if (type.category !== "image" && kind !== "content")
    return error(415, "头像和封面只能使用图片");
  const limit =
    type.category === "video" ? env.maxVideoBytes : env.maxImageBytes;
  if (bytes.byteLength > limit)
    return error(413, `文件不能超过 ${Math.round(limit / 1024 / 1024)}MB`);

  const bookIdRaw = form.get("bookId");
  const noteIdRaw = form.get("noteId");
  let links: { bookId: string | null; noteId: string | null };
  try {
    links = await resolveMediaLinks(user.id, kind, {
      bookId:
        typeof bookIdRaw === "string" && bookIdRaw
          ? idSchema.parse(bookIdRaw)
          : null,
      noteId:
        typeof noteIdRaw === "string" && noteIdRaw
          ? idSchema.parse(noteIdRaw)
          : null,
    });
  } catch (e) {
    if (e instanceof NotFoundError || e instanceof ValidationError)
      return error(404, e.message);
    return error(400, "无效的关联对象");
  }

  const storage = getStorage();
  const key = buildStorageKey(kind, user.id, type.ext);
  await storage.put(key, bytes, type.mime);
  let asset;
  try {
    asset = await recordMediaAsset(user.id, {
      kind,
      storageKey: key,
      mimeType: type.mime,
      size: bytes.byteLength,
      originalName: file.name,
      ...links,
    });
  } catch (e) {
    await storage.delete(key).catch(() => undefined);
    console.error("[upload]", e);
    return error(500, "保存失败，请重试");
  }

  const url = mediaUrl(asset.id, asset.mimeType);
  if (kind === "avatar") {
    await setUserImage(user.id, url);
    for (const old of await listOtherAvatars(user.id, asset.id)) {
      await deleteMediaRecord(user.id, old.id);
      await storage.delete(old.storageKey).catch(() => undefined);
    }
  }

  return NextResponse.json({
    id: asset.id,
    url,
    mimeType: asset.mimeType,
    kind,
  });
}
