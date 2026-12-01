import type { CoverStyle } from "@/lib/db/schema/library";

/** Miniature two-ink prints for the facing pages; the binding colour belongs to the book. */
export function MarginalPrint({ style }: { style: CoverStyle }) {
  return (
    <svg
      className="arc-print"
      viewBox="0 0 100 112"
      fill="none"
      aria-hidden="true"
    >
      {style === "classic" || style === "weave" || style === "image" ? (
        <>
          <circle cx="70" cy="36" r="15" fill="var(--print-sun)" />
          <path d="M8 80 33 34l17 25L64 45l29 40H8z" fill="currentColor" />
          <path
            d="m13 77 19-35-3 21 6-3-4 11m12-10 6 7 16-18-9 20"
            stroke="var(--print-paper)"
            strokeWidth="1.6"
          />
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M8 ${88 + i * 3}q18 -4 38 -1t45 -2`}
              stroke="currentColor"
              opacity={1 - i * 0.17}
            />
          ))}
        </>
      ) : style === "geometric" || style === "folio" ? (
        <g transform="rotate(-18 50 60)">
          <circle cx="49" cy="60" r="29" fill="var(--print-sun)" />
          <circle cx="49" cy="60" r="29" stroke="currentColor" />
          {[7, 17, 25].map((n) => (
            <ellipse
              key={n}
              cx="49"
              cy="60"
              rx={n}
              ry="29"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          ))}
          <ellipse
            cx="49"
            cy="61"
            rx="44"
            ry="8"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle cx="85" cy="55" r="3" fill="currentColor" />
          <path
            d="m25 11 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM80 27l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"
            fill="currentColor"
          />
        </g>
      ) : (
        <>
          <path d="M14 90V50a35 35 0 0 1 70 0v40z" fill="currentColor" />
          <path d="M23 87V50a26 26 0 0 1 52 0v37z" fill="var(--print-paper)" />
          <circle cx="58" cy="48" r="10" fill="var(--print-sun)" />
          <path
            d="m23 80 17-17 12 8 12-11 11 8v19H23z"
            fill="currentColor"
            opacity=".6"
          />
          <path
            d="M48 23v64M23 55h52M9 94h80m-78 4h76"
            stroke="currentColor"
            strokeWidth="2"
          />
        </>
      )}
    </svg>
  );
}
