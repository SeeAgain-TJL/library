import type { CSSProperties } from "react";
import type { BookSummary } from "@/lib/dal/books";
export type Jacket = Pick<
  BookSummary,
  "title" | "color" | "coverStyle" | "coverUrl"
>;

function Print({ style }: { style: Jacket["coverStyle"] }) {
  if (style === "weave" || style === "folio")
    return <div className="jacket-print" />;
  return (
    <svg
      className="jacket-print"
      viewBox="0 0 200 160"
      preserveAspectRatio="xMidYMax slice"
      fill="none"
      aria-hidden="true"
    >
      {style === "classic" ? (
        <g fill="currentColor" transform="rotate(24 100 90)">
          <path
            d="M100 190 Q103 105 94 9"
            stroke="currentColor"
            strokeWidth="2"
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} transform={`translate(0 ${i * 25})`}>
              <path d="M99 48 Q62 46 53 6 Q87 12 99 48Z" />
              <path d="M100 60 Q132 52 145 14 Q111 23 100 60Z" />
            </g>
          ))}
        </g>
      ) : style === "geometric" ? (
        <g transform="rotate(-23 100 90)" stroke="currentColor">
          <circle cx="100" cy="89" r="68" strokeWidth="2" />
          {[14, 33, 52].map((rx) => (
            <ellipse key={rx} cx="100" cy="89" rx={rx} ry="68" />
          ))}
          <ellipse cx="100" cy="89" rx="96" ry="17" strokeWidth="2" />
          <circle cx="182" cy="73" r="5" fill="currentColor" />
        </g>
      ) : style === "arcade" ? (
        <g stroke="currentColor" strokeWidth="5">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={`M${-18 + i * 9} 165 V90 a${96 - i * 9} ${96 - i * 9} 0 0 1 ${192 - i * 18} 0 V165`}
            />
          ))}
        </g>
      ) : (
        <g fill="currentColor">
          <circle cx="146" cy="49" r="22" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path
              key={i}
              d={`M-20 ${96 + 12 * i} Q26 ${50 + 12 * i} 79 ${91 + 12 * i} T220 ${86 + 12 * i}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={i % 3 === 0 ? 3 : 1.7}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
export function Cover({
  book,
  leafTitle,
}: {
  book: Jacket;
  leafTitle?: string;
}) {
  const style = book.coverUrl
    ? "image"
    : book.coverStyle === "image"
      ? "minimal"
      : book.coverStyle;
  return (
    <div
      className="book-object"
      data-style={style}
      style={{ "--binding": book.color } as CSSProperties}
      aria-hidden="true"
    >
      <div className="bound-pages">
        {leafTitle && <span className="arc-leaf-title">{leafTitle}</span>}
      </div>
      <div
        className="bound-front"
        style={
          book.coverUrl
            ? {
                backgroundImage: `linear-gradient(180deg,#17161b99,transparent 76%),url("${book.coverUrl}")`,
              }
            : undefined
        }
      >
        {!book.coverUrl && <Print style={style} />}
        <span className="bound-title">{book.title}</span>
      </div>
    </div>
  );
}
