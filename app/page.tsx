import { listPublicBooks, listRecentPublicNotes } from "@/lib/dal";
import Link from "next/link";
import { searchPublic } from "@/lib/dal/search";
import { bookPath } from "@/lib/routes";
import { shelfEntries } from "@/lib/dal/shelf";
import { NightHall } from "@/components/hall/NightHall";
import { buildExhibits } from "@/components/hall/exhibits";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { q } = await searchParams;
  const term = typeof q === "string" ? q.trim().slice(0, 100) : "";
  if (term) {
    const hits = await searchPublic(term);
    return (
      <section className="shell public-results">
        <Link href="/">← 返回书墙</Link>
        <h1>搜索公开馆藏</h1>
        <form action="/" role="search">
          <input
            type="search"
            name="q"
            aria-label="搜索公开馆藏"
            maxLength={100}
            defaultValue={term}
            required
          />
          <button>搜索</button>
        </form>
        <p className="results-summary">
          {hits.books.length} 本书，{hits.notes.length} 篇笔记
        </p>
        <ul>
          {hits.books.map((book) => (
            <li key={book.id}>
              <Link
                aria-label={`翻开《${book.title}》`}
                href={bookPath(book.owner.username, book.slug)}
              >
                {book.title}
              </Link>
              <small>{book.owner.name}</small>
            </li>
          ))}
          {hits.notes.map((note) => (
            <li key={note.id}>
              <Link
                href={
                  bookPath(note.authorUsername, note.bookSlug) +
                  "/notes/" +
                  note.id
                }
              >
                {note.title}
              </Link>
              <small>{note.bookTitle}</small>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  const size = 24;
  const [books, recent] = await Promise.all([
    listPublicBooks(size, 0),
    listRecentPublicNotes(12),
  ]);
  const pageBooks = books.slice(0, size);
  const entries = shelfEntries(pageBooks.map((b) => b.id));

  return (
    <>
      <link
        rel="preload"
        as="image"
        href="/art/hall-entrance-mobile.webp"
        media="(max-width: 720px)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        imageSrcSet="/art/hall-entrance-desktop.webp 1440w, /art/hall-entrance-desktop-wide.webp 2560w"
        imageSizes="100vw"
        media="(width > 720px)"
        fetchPriority="high"
      />
      <NightHall exhibits={buildExhibits(pageBooks, recent, entries)} />
    </>
  );
}
