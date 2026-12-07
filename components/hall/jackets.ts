/** The exhibition's removable dust jackets; never replace the work or its original plate. */
import { landscapes } from "@/lib/landscapes";

export const JACKET_RATIO = 2 / 3;
export const jacketSrc = (index: number) =>
  `/art/landscapes/${landscapes[index % landscapes.length]}.webp`;
export const jacketKind = {
  book: "藏书",
  note: "手记",
  plate: "图版",
} as const;
