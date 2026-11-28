/** Pure helpers shared by server and client. Media is always served via /api/media (auth-checked). */
const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

export function extensionForMime(mime: string): string {
  return EXT_BY_MIME[mime] ?? "bin";
}

export function mediaUrl(id: string, mime: string): string {
  return `/api/media/${id}.${extensionForMime(mime)}`;
}

export function isVideoUrl(url: string): boolean {
  return (
    /\/api\/media\/[^/?#]+\.(mp4|webm)(?:[?#]|$)/i.test(url) ||
    /\.(mp4|webm)(?:[?#]|$)/i.test(url)
  );
}

/** "abc123.png" -> "abc123" (or null if malformed). */
export function parseMediaParam(param: string): string | null {
  const m = /^([0-9a-zA-Z]{8,64})(?:\.[a-z0-9]{2,5})?$/.exec(param);
  return m ? m[1] : null;
}
