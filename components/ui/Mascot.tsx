"use client";
import { useEffect, useRef, type CSSProperties } from "react";

export type Mood = "idle" | "happy" | "shy" | "wow" | "sad" | "sleepy";

/**
 * 帆帆, the library's sailor cat. Pupils follow the pointer; moods swap the face.
 * Drawn for this site as a single inline SVG so it stays sharp at any size.
 */
export function Mascot({
  mood = "idle",
  follow = true,
  size = 120,
  className = "",
  style,
}: {
  mood?: Mood;
  follow?: boolean;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = root.current;
    if (
      !el ||
      !follow ||
      !matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)")
        .matches
    )
      return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      if (!el.getClientRects().length) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height * 0.5);
        const reach = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1, reach / 260);
        el.style.setProperty("--mx", ((dx / reach) * 3.6 * pull).toFixed(2));
        el.style.setProperty("--my", ((dy / reach) * 3.2 * pull).toFixed(2));
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, [follow]);
  return (
    <svg
      ref={root}
      className={`mascot mood-${mood} ${className}`}
      viewBox="0 0 160 160"
      width={size}
      height={size}
      style={style}
      aria-hidden="true"
    >
      <g className="m-tail">
        <path d="M118 132 C146 128 150 98 136 88" />
      </g>
      <ellipse className="m-body" cx="80" cy="134" rx="38" ry="22" />
      <path
        className="m-collar"
        d="M44 118 L80 146 L116 118 L112 140 Q80 158 48 140 Z"
      />
      <path className="m-stripe" d="M50 126 L80 149 L110 126" />
      <path
        className="m-bow"
        d="M80 136 l-14 -8 l2 16 Z M80 136 l14 -8 l-2 16 Z"
      />
      <circle className="m-knot" cx="80" cy="136" r="4.5" />
      <path className="m-ear" d="M34 58 L40 12 L76 38 Z" />
      <path className="m-ear" d="M126 58 L120 12 L84 38 Z" />
      <path className="m-ear-in" d="M42 48 L45 24 L64 39 Z" />
      <path className="m-ear-in" d="M118 48 L115 24 L96 39 Z" />
      <ellipse className="m-head" cx="80" cy="76" rx="56" ry="47" />
      <path className="m-hat" d="M60 32 Q80 18 100 32 L96 40 Q80 34 64 40 Z" />
      <line className="m-whisker" x1="30" y1="86" x2="12" y2="81" />
      <line className="m-whisker" x1="30" y1="93" x2="12" y2="95" />
      <line className="m-whisker" x1="130" y1="86" x2="148" y2="81" />
      <line className="m-whisker" x1="130" y1="93" x2="148" y2="95" />
      <ellipse className="m-blush" cx="45" cy="95" rx="9" ry="5" />
      <ellipse className="m-blush" cx="115" cy="95" rx="9" ry="5" />
      <g className="m-eyes">
        <g className="m-eye">
          <ellipse cx="60" cy="78" rx="9.5" ry="12.5" />
          <circle className="m-shine" cx="63" cy="73" r="3.8" />
          <circle className="m-shine" cx="57" cy="83" r="1.7" />
        </g>
        <g className="m-eye">
          <ellipse cx="100" cy="78" rx="9.5" ry="12.5" />
          <circle className="m-shine" cx="103" cy="73" r="3.8" />
          <circle className="m-shine" cx="97" cy="83" r="1.7" />
        </g>
      </g>
      <path className="m-happy" d="M50 82 Q60 68 70 82 M90 82 Q100 68 110 82" />
      <path className="m-sad-brow" d="M50 62 L68 66 M110 62 L92 66" />
      <path className="m-mouth" d="M70 96 Q75 103 80 96 Q85 103 90 96" />
      <ellipse className="m-mouth-o" cx="80" cy="100" rx="5" ry="6" />
      <path className="m-mouth-sad" d="M71 102 Q80 94 89 102" />
      <g className="m-paws">
        <circle cx="58" cy="80" r="15" />
        <circle cx="102" cy="80" r="15" />
        <path d="M52 72 v6 M58 70 v7 M64 72 v6 M96 72 v6 M102 70 v7 M108 72 v6" />
      </g>
      <g className="m-zzz">
        <text x="122" y="40">
          z
        </text>
        <text x="136" y="26">
          z
        </text>
      </g>
    </svg>
  );
}

/** The small head used as the site mark. */
export function MascotMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      className="mascot-mark"
      viewBox="0 0 64 56"
      width={size}
      height={size * 0.875}
      aria-hidden="true"
    >
      <path
        d="M8 24 L12 2 L28 14 Z M56 24 L52 2 L36 14 Z"
        fill="#fff"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M13 18 L15 8 L23 15 Z M51 18 L49 8 L41 15 Z" fill="#ff8db4" />
      <ellipse
        cx="32"
        cy="32"
        rx="26"
        ry="21"
        fill="#fff"
        stroke="currentColor"
        strokeWidth="3"
      />
      <ellipse cx="23" cy="32" rx="4.2" ry="5.6" fill="currentColor" />
      <ellipse cx="41" cy="32" rx="4.2" ry="5.6" fill="currentColor" />
      <circle cx="24.5" cy="30" r="1.6" fill="#fff" />
      <circle cx="42.5" cy="30" r="1.6" fill="#fff" />
      <ellipse cx="15" cy="40" rx="4" ry="2.4" fill="#ff8db4" opacity=".75" />
      <ellipse cx="49" cy="40" rx="4" ry="2.4" fill="#ff8db4" opacity=".75" />
      <path
        d="M27 40 q2.5 3 5 0 q2.5 3 5 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
