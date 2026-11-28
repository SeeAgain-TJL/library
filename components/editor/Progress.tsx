"use client";
import { useEffect, useState } from "react";
export default function Progress() {
  const [n, set] = useState(0);
  useEffect(() => {
    const run = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      set(
        max <= 0
          ? 100
          : Math.max(0, Math.min(100, Math.round((scrollY / max) * 100))),
      );
    };
    run();
    window.addEventListener("scroll", run, { passive: true });
    window.addEventListener("resize", run);
    return () => {
      window.removeEventListener("scroll", run);
      window.removeEventListener("resize", run);
    };
  }, []);
  return (
    <progress className="progress" aria-label="阅读进度" max={100} value={n} />
  );
}
