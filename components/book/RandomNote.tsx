"use client";
import { useRouter } from "next/navigation";
import { Dices } from "lucide-react";
export function RandomNote({ paths }: { paths: string[] }) {
  const router = useRouter();
  return (
    <button
      className="random-note"
      onClick={() => {
        router.push(paths[Math.floor(Math.random() * paths.length)]);
      }}
    >
      <Dices size={17} /> 盲翻一页
    </button>
  );
}
