import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getMediaForViewer } from "@/lib/dal";
import { parseMediaParam } from "@/lib/media/url";
import { getStorage } from "@/lib/storage";

const notFound = () => new NextResponse("Not found", { status: 404 });

function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | "invalid" | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === "" && m[2] === "")) return "invalid";
  let start: number;
  let end: number;
  if (m[1] === "") {
    const suffix = Number(m[2]);
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start > end || start >= size) return "invalid";
  return { start, end };
}

/**
 * Serves uploaded files. Authorization is checked on every request; files live
 * outside /public and are addressed by asset id (never by path), so traversal is impossible.
 * Unauthorized and missing both return 404 so private assets can't be probed.
 */
export async function GET(
  req: NextRequest,
  ctx: RouteContext<"/api/media/[file]">,
) {
  const { file } = await ctx.params;
  const id = parseMediaParam(file);
  if (!id) return notFound();

  const viewer = await getCurrentUser();
  const hit = await getMediaForViewer(viewer ? { id: viewer.id } : null, id);
  if (!hit) return notFound();

  const storage = getStorage();
  const info = await storage.stat(hit.asset.storageKey);
  if (!info) return notFound();

  const headers = new Headers({
    "Content-Type": hit.asset.mimeType,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Content-Disposition":
      hit.asset.mimeType === "application/pdf"
        ? "attachment; filename=note.pdf"
        : "inline",
    // Visibility can change, so every access is re-authorized.
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
  });

  const range = parseRange(req.headers.get("range"), info.size);
  if (range === "invalid") {
    headers.set("Content-Range", `bytes */${info.size}`);
    return new NextResponse(null, { status: 416, headers });
  }
  const read = await storage.read(hit.asset.storageKey, range ?? undefined);
  if (!read) return notFound();

  if (range) {
    headers.set(
      "Content-Range",
      `bytes ${range.start}-${range.end}/${info.size}`,
    );
    headers.set("Content-Length", String(range.end - range.start + 1));
    return new NextResponse(read.stream, { status: 206, headers });
  }
  headers.set("Content-Length", String(info.size));
  return new NextResponse(read.stream, { status: 200, headers });
}
