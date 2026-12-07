"use client";
import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { fullPlate, type Plate } from "./plates";

export default function PlateViewer({
  plate,
  detail,
  studyHref,
  minimal = false,
  onClose,
}: {
  plate: Plate;
  detail: boolean;
  studyHref?: string;
  minimal?: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const [zoom, setZoom] = useState(detail);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
      el.close();
    };
  }, []);
  useLayoutEffect(() => {
    const el = stage.current;
    if (zoom && el)
      el.scrollTo(
        el.scrollWidth * plate.x - el.clientWidth / 2,
        el.scrollHeight * plate.y - el.clientHeight / 2,
      );
  }, [zoom, plate]);
  return (
    <dialog
      ref={dialog}
      className={minimal ? "plate-dialog art-lightbox" : "plate-dialog"}
      aria-labelledby="plate-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header>
        <div className={minimal ? "sr-only" : undefined}>
          {!minimal && <small>图版细读</small>}
          <h2 id="plate-title">{plate.title}</h2>
        </div>
        <div className="plate-tools">
          {(minimal || plate.file === "regatta") && (
            <Link
              className="collect-verse"
              href="/library/clippings?from=verse"
              onClick={onClose}
            >
              {minimal ? "收藏这句" : "摘录配诗"}
            </Link>
          )}
          <button onClick={() => setZoom(!zoom)} aria-pressed={zoom}>
            {zoom ? <Minus size={17} /> : <Plus size={17} />}{" "}
            {zoom ? "适应窗口" : "原寸细看"}
          </button>
          <button onClick={onClose} aria-label="关闭图版">
            <X size={22} />
          </button>
        </div>
      </header>
      <div
        className={`plate-viewport ${zoom ? "zoomed" : ""}`}
        ref={stage}
        tabIndex={0}
        aria-label="图像区域，原寸模式可拖动或用方向键移动"
        onPointerDown={(e) => {
          if (!zoom || e.pointerType !== "mouse" || e.button !== 0) return;
          const el = e.currentTarget;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: el.scrollLeft,
            top: el.scrollTop,
          };
          el.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const p = drag.current;
          if (p)
            e.currentTarget.scrollTo(
              p.left + p.x - e.clientX,
              p.top + p.y - e.clientY,
            );
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onPointerUp={(e) => {
          drag.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        }}
      >
        <Image
          src={fullPlate(plate)}
          alt={plate.alt}
          width={4096}
          height={plate.height}
          unoptimized
          draggable={false}
        />
      </div>
      {!minimal && (
        <footer>
          <strong>{plate.spot}</strong>
          <p>{plate.observation}</p>
          <small>{plate.credit}</small>
          {studyHref && (
            <Link className="study-link" href={studyHref} onClick={onClose}>
              读这篇观察手记 ↗
            </Link>
          )}
        </footer>
      )}
    </dialog>
  );
}
