"use client";
import Image from "next/image";
import { useState } from "react";
import { Expand } from "lucide-react";
import { fullPlate, type Plate } from "./plates";
import PlateViewer from "./PlateViewer";
export default function StudyPlate({ plate }: { plate: Plate }) {
  const [open, setOpen] = useState(false);
  return (
    <figure className="study-plate">
      <button
        onClick={() => setOpen(true)}
        aria-label={`全屏查看${plate.title}`}
      >
        <Image
          src={fullPlate(plate)}
          alt={plate.alt}
          width={4096}
          height={plate.height}
          unoptimized
        />
        <span>
          <Expand size={16} /> 细看图版
        </span>
      </button>
      <figcaption>
        {plate.title} · {plate.credit}
      </figcaption>
      {open && (
        <PlateViewer
          plate={plate}
          detail={false}
          onClose={() => setOpen(false)}
        />
      )}
    </figure>
  );
}
