import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { searchPublic } from "@/lib/dal";
import { searchOwn } from "@/lib/dal/search";
import { bookPath, editPath, editNotePath } from "@/lib/routes";

export type SearchItem = {
  kind: "note" | "book" | "clipping";
  title: string;
  detail: string;
  href: string;
  mine: boolean;
  draft?: boolean;
};

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  const items: SearchItem[] = [];
  if (q) {
    const viewer = await getCurrentUser();
    const seen = new Set<string>();
    if (viewer) {
      const own = await searchOwn(viewer.id, q, 6);
      for (const note of own.notes) {
        seen.add(note.id);
        items.push({
          kind: "note",
          title: note.title,
          detail: `${note.bookTitle}｜${note.snippet}`,
          href: editNotePath(note.bookId, note.id),
          mine: true,
          draft: note.status === "draft",
        });
      }
      for (const clip of own.clippings)
        items.push({
          kind: "clipping",
          title:
            clip.body.length > 48 ? clip.body.slice(0, 48) + "…" : clip.body,
          detail: clip.source,
          href: `/library/clippings?entry=${clip.id}`,
          mine: true,
        });
      for (const book of own.books) {
        seen.add(book.id);
        items.push({
          kind: "book",
          title: book.title,
          detail: "我的书",
          href: editPath(book.id),
          mine: true,
        });
      }
    }
    const pub = await searchPublic(q, 6);
    for (const note of pub.notes)
      if (!seen.has(note.id))
        items.push({
          kind: "note",
          title: note.title,
          detail: `${note.bookTitle}｜${note.snippet}`,
          href: `${bookPath(note.authorUsername, note.bookSlug)}/notes/${note.id}`,
          mine: false,
        });
    for (const book of pub.books)
      if (!seen.has(book.id))
        items.push({
          kind: "book",
          title: book.title,
          detail: book.owner.name,
          href: bookPath(book.owner.username, book.slug),
          mine: false,
        });
  }
  return NextResponse.json(
    { q, items },
    { headers: { "Cache-Control": "no-store" } },
  );
}
