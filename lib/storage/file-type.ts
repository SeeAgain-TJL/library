/**
 * Identify uploads by their leading bytes, not by the client-declared MIME type or
 * file name. SVG/HTML are deliberately unsupported (script injection risk).
 */
export type DetectedType = {
  mime: string;
  ext: string;
  category: "image" | "video" | "attachment";
};

function ascii(bytes: Uint8Array, start: number, len: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + len));
}

export function detectFileType(bytes: Uint8Array): DetectedType | null {
  if (bytes.length < 12) return null;
  if (ascii(bytes, 0, 5) === "%PDF-")
    return { mime: "application/pdf", ext: "pdf", category: "attachment" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return { mime: "image/jpeg", ext: "jpg", category: "image" };
  if (
    bytes[0] === 0x89 &&
    ascii(bytes, 1, 3) === "PNG" &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a
  )
    return { mime: "image/png", ext: "png", category: "image" };
  if (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a")
    return { mime: "image/gif", ext: "gif", category: "image" };
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP")
    return { mime: "image/webp", ext: "webp", category: "image" };
  if (ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4);
    if (brand === "avif" || brand === "avis")
      return { mime: "image/avif", ext: "avif", category: "image" };
    if (
      [
        "isom",
        "iso2",
        "iso4",
        "iso5",
        "iso6",
        "mp41",
        "mp42",
        "avc1",
        "M4V ",
        "dash",
      ].includes(brand)
    )
      return { mime: "video/mp4", ext: "mp4", category: "video" };
  }
  if (
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  )
    return { mime: "video/webm", ext: "webm", category: "video" };
  return null;
}
