"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Adjacent = { id: string; title: string } | null;
export function NotePager({
  base,
  prev,
  next,
}: {
  base: string;
  prev: Adjacent;
  next: Adjacent;
}) {
  const router = useRouter();
  const leaf = useRef<HTMLDivElement>(null);
  const turning = useRef(false);
  function navigate(
    event: { preventDefault: () => void },
    href: string,
    forward: boolean,
  ) {
    const el = leaf.current;
    if (
      !el ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !el.animate
    )
      return;
    event.preventDefault();
    if (turning.current) return;
    turning.current = true;
    el.style.transformOrigin = forward ? "left center" : "right center";
    const animation = el.animate(
      [
        { opacity: 0, transform: "perspective(950px) rotateY(0)" },
        { opacity: 0.92, offset: 0.24 },
        {
          opacity: 0,
          transform: `perspective(950px) rotateY(${forward ? -102 : 102}deg)`,
        },
      ],
      { duration: 330, easing: "ease-in-out" },
    );
    animation.finished
      .then(() => router.push(href))
      .catch(() => {})
      .finally(() => {
        turning.current = false;
      });
  }
  return (
    <nav className="note-pager" aria-label="篇目翻页">
      <div className="reader-turn" ref={leaf} aria-hidden="true" />
      {prev ? (
        <Link
          href={`${base}/notes/${prev.id}`}
          onNavigate={(e) => navigate(e, `${base}/notes/${prev.id}`, false)}
        >
          <ChevronLeft size={18} />
          <span>
            <small>上一篇</small>
            {prev.title}
          </span>
        </Link>
      ) : (
        <Link href={base}>
          <ChevronLeft size={18} />
          返回目录
        </Link>
      )}
      {next && (
        <Link
          href={`${base}/notes/${next.id}`}
          onNavigate={(e) => navigate(e, `${base}/notes/${next.id}`, true)}
        >
          <span>
            <small>下一篇</small>
            {next.title}
          </span>
          <ChevronRight size={18} />
        </Link>
      )}
    </nav>
  );
}
