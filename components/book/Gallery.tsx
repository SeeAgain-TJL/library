"use client";
import { useState } from "react";
import { CanalImage } from "./CanalImage";
import PlateViewer from "./PlateViewer";
import { plates } from "./plates";
import { featuredVerse } from "@/components/clippings/featured";

export default function Gallery() {
  const [open, setOpen] = useState(false);
  return (
    <section className="canal-panorama" aria-labelledby="cover-verse">
      <button
        className="panorama-image"
        type="button"
        aria-label="查看威尼斯 4K 原图"
        onClick={() => setOpen(true)}
      >
        <CanalImage />
      </button>
      <h1 id="cover-verse">{featuredVerse.body}</h1>
      {open && (
        <PlateViewer
          plate={plates.canal}
          detail={false}
          minimal
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
