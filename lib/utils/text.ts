/** Markdown -> rough plain text, for excerpts and word counts. */
export function toPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?(```|$)/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function excerpt(markdown: string, max = 160): string {
  const text = toPlainText(markdown);
  return text.length <= max ? text : text.slice(0, max).trimEnd() + "…";
}

const CJK = /[\u3400-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g;

/** Word count that treats each CJK character as one word and Latin runs as words. */
export function countWords(markdown: string): number {
  const text = toPlainText(markdown);
  const cjk = text.match(CJK)?.length ?? 0;
  const latin =
    text
      .replace(CJK, " ")
      .match(/[A-Za-z0-9\u00C0-\u024F]+(?:['’-][A-Za-z0-9]+)*/g)?.length ?? 0;
  return cjk + latin;
}

/** Reading time in minutes (≈ 400 CJK chars or 220 Latin words per minute). */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 300));
}

/** Escape LIKE wildcards; use with  ESCAPE '\\'. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (m) => "\\" + m);
}
