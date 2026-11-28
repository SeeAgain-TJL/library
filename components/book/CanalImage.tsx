import Image from "next/image";
import { plates } from "./plates";
export function CanalImage() {
  return (
    <picture>
      <source media="(max-width: 600px)" srcSet="/art/canal-768.webp" />
      <Image
        src="/art/canal-1536.webp"
        width={1536}
        height={1048}
        alt={plates.canal.alt}
        loading="eager"
        fetchPriority="high"
        unoptimized
      />
    </picture>
  );
}
