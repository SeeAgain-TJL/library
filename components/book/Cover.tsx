import type { CSSProperties } from "react";
import type { BookSummary } from "@/lib/dal/books";
import { landscapeUrl, naturalJacket } from "@/lib/landscapes";
import "./cover.css";
export type Jacket = Pick<
  BookSummary,
  "title" | "color" | "coverStyle" | "coverUrl"
>;
export function Cover({
  book,
  leafTitle,
}: {
  book: Jacket;
  leafTitle?: string;
}) {
  const photo = naturalJacket(book.coverStyle, book.title);
  const art = book.coverUrl || landscapeUrl(photo);
  return (
    <div
      className="book-object landscape-book"
      data-style={book.coverUrl ? "image" : photo}
      style={{ "--binding": book.color } as CSSProperties}
      aria-hidden="true"
    >
      <div className="bound-pages">
        {leafTitle && <span className="arc-leaf-title">{leafTitle}</span>}
      </div>
      <div className="bound-front" style={{ backgroundImage: `url("${art}")` }}>
        <span
          className="bound-title"
          data-length={book.title.length > 10 ? "long" : "short"}
        >
          {book.title}
        </span>
      </div>
    </div>
  );
}
