import { landscapeUrl, landscapes } from "@/lib/landscapes";
import type { BookSummary } from "@/lib/dal/books";
import type { RecentNote } from "@/lib/dal/notes";
import type { ShelfEntry } from "@/lib/dal/shelf";
import { plateFor, plates } from "@/components/book/plates";
import { bookPath } from "@/lib/routes";

export type PlateKey = keyof typeof plates;

/** One thing the night hall can put on the wall and bring forward. Plain data, safe to pass to the client. */
export type Exhibit = {
  id: string;
  kind: "book" | "note" | "plate";
  title: string;
  /** Short label above the title, e.g. "藏书 · 3 篇". */
  kicker: string;
  byline: string;
  line: string;
  href: string | null;
  color: string;
  art: PlateKey;
  cover: string | null;
  entries: string[];
  body: string;
  english: string;
};

const clip = (text: string, size: number) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > size ? `${flat.slice(0, size - 1)}…` : flat;
};

const plateOrder: PlateKey[] = ["regatta", "carina", "valley", "canal"];

export function buildExhibits(
  books: BookSummary[],
  notes: RecentNote[],
  entries: Record<string, ShelfEntry[]>,
  limit = 12,
): Exhibit[] {
  const fromBook = (b: BookSummary): Exhibit => {
    const pages = entries[b.id] ?? [];
    const jacket = landscapes.find((key) => key === b.coverStyle);
    return {
      id: `book-${b.id}`,
      kind: "book",
      title: b.title,
      kicker: `藏书 · ${b.noteCount} 篇`,
      byline: b.owner.name,
      line: clip(
        b.description || pages[0]?.excerpt || "一本正在生长的书。",
        54,
      ),
      href: bookPath(b.owner.username, b.slug),
      color: b.color,
      art: plateFor(b).file as PlateKey,
      cover: b.coverUrl ?? (jacket ? landscapeUrl(jacket) : null),
      entries: pages.map((p) => p.title),
      body: clip(pages.map((p) => p.excerpt).join(" "), 220),
      english: "From the stacks",
    };
  };
  const fromNote = (n: RecentNote): Exhibit => ({
    id: `note-${n.id}`,
    kind: "note",
    title: n.title,
    kicker: `笔记 · 《${n.bookTitle}》`,
    byline: n.authorName,
    line: clip(n.excerpt, 54),
    href: `${bookPath(n.authorUsername, n.bookSlug)}/notes/${n.id}`,
    color: n.bookColor,
    art: plateFor({ coverStyle: n.coverStyle }).file as PlateKey,
    cover: null,
    entries: [],
    body: clip(n.excerpt, 220),
    english: "Field note",
  });
  const fromPlate = (key: PlateKey): Exhibit => {
    const p = plates[key];
    return {
      id: `plate-${key}`,
      kind: "plate",
      title: p.title,
      kicker: `图版 · ${p.english}`,
      byline: p.credit,
      line: clip(p.observation, 54),
      href: null,
      color: "#1d2a33",
      art: key,
      cover: null,
      entries: [p.spot],
      body: p.observation,
      english: p.english,
    };
  };

  const out: Exhibit[] = [];
  const rounds = Math.max(books.length, notes.length, plateOrder.length);
  for (let i = 0; i < rounds && out.length < limit; i++) {
    if (books[i]) out.push(fromBook(books[i]));
    if (notes[i]) out.push(fromNote(notes[i]));
    if (plateOrder[i]) out.push(fromPlate(plateOrder[i]));
  }
  return out.slice(0, limit);
}
