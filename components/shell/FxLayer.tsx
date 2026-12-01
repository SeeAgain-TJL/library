"use client";
import { useEffect, useState } from "react";
import { prefersLessMotion } from "@/lib/client/bus";

const SPARK_COLORS = ["#ffd84d", "#ff8db4", "#59b7ff", "#47d19b"];

/** Star sparks for buttons marked data-spark, after React Bits ClickSpark's star shape. */
function spark(x: number, y: number) {
  for (let i = 0; i < 9; i++) {
    const star = document.createElement("span");
    const angle = (Math.PI * 2 * i) / 9 + Math.random() * 0.5;
    const reach = 26 + Math.random() * 26;
    star.className = "spark";
    star.style.left = `${x}px`;
    star.style.top = `${y}px`;
    star.style.setProperty("--dx", `${Math.cos(angle) * reach}px`);
    star.style.setProperty("--dy", `${Math.sin(angle) * reach}px`);
    star.style.setProperty("--spin", `${Math.round(Math.random() * 180)}deg`);
    star.style.color = SPARK_COLORS[i % SPARK_COLORS.length];
    star.addEventListener("animationend", () => star.remove(), { once: true });
    document.body.appendChild(star);
  }
}

/** Manga-style "!" burst that confirms a save, plus the shared spark listener. */
export function FxLayer() {
  const [bursts, setBursts] = useState<{ id: number; text: string }[]>([]);
  useEffect(() => {
    let id = 0;
    const onBurst = (event: Event) => {
      const text = (event as CustomEvent<string>).detail;
      const key = ++id;
      setBursts((list) => [...list.slice(-1), { id: key, text }]);
      window.setTimeout(
        () => setBursts((list) => list.filter((item) => item.id !== key)),
        1500,
      );
    };
    const onDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target?.closest("[data-spark]") || prefersLessMotion()) return;
      spark(event.clientX, event.clientY);
    };
    window.addEventListener("library:burst", onBurst);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("library:burst", onBurst);
      document.removeEventListener("pointerdown", onDown);
    };
  }, []);
  return (
    <div className="fx-layer" role="status" aria-live="polite">
      {bursts.map((burst) => (
        <div key={burst.id} className="burst">
          <svg viewBox="0 0 220 160" aria-hidden="true">
            <g className="burst-lines">
              {Array.from({ length: 16 }, (_, i) => {
                const a = (i / 16) * Math.PI * 2;
                return (
                  <line
                    key={i}
                    x1={110 + Math.cos(a) * 78}
                    y1={80 + Math.sin(a) * 58}
                    x2={110 + Math.cos(a) * 104}
                    y2={80 + Math.sin(a) * 78}
                  />
                );
              })}
            </g>
            <polygon
              className="burst-star"
              points={Array.from({ length: 24 }, (_, i) => {
                const a = (i / 24) * Math.PI * 2;
                const r = i % 2 ? 0.74 : 1;
                return `${110 + Math.cos(a) * 82 * r},${80 + Math.sin(a) * 58 * r}`;
              }).join(" ")}
            />
          </svg>
          <span>{burst.text}</span>
        </div>
      ))}
    </div>
  );
}
