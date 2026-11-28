"use client";
import { useState } from "react";
import Image from "next/image";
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
        aria-label="查看帆船赛 4K 原图"
        onClick={() => setOpen(true)}
      >
        <picture>
          <source media="(max-width: 600px)" srcSet="/art/regatta-768.webp" />
          <source media="(min-width: 1800px)" srcSet="/art/regatta-4096.webp" />
          <Image
            src="/art/regatta-1536.webp"
            width={1536}
            height={1085}
            alt={plates.regatta.alt}
            loading="eager"
            fetchPriority="high"
            unoptimized
          />
        </picture>
      </button>
      <h1 id="cover-verse">{featuredVerse.body}</h1>
      {open && (
        <PlateViewer
          plate={plates.regatta}
          detail={false}
          minimal
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
