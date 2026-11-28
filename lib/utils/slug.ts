import { createId } from "./id";

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * URL slug from a title. Latin text is transliterated to [a-z0-9-];
 * titles without any Latin characters (e.g. 《网络安全》) fall back to "vol-xxxxxx"
 * so the slug is never empty. Users may set a custom slug in book settings.
 */
export function slugify(input: string): string {
  const base = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return base.length >= 2 ? base : `vol-${createId(6).toLowerCase()}`;
}
