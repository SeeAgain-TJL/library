import type { BookSummary } from "@/lib/dal/books";
import { shelfEntries } from "@/lib/dal/shelf";
import { Shelf } from "./Shelf";

export function Catalogue({
  books,
  ownerId,
  title,
}: {
  books: BookSummary[];
  ownerId?: string;
  title?: string;
}) {
  return (
    <Shelf
      books={books}
      manage={Boolean(ownerId)}
      title={title}
      entries={shelfEntries(
        books.map((book) => book.id),
        ownerId,
      )}
    />
  );
}
