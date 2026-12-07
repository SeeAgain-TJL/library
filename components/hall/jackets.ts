/** The exhibition's removable dust jackets; never replace the work or its original plate. */
import { landscapeUrl, type Landscape } from "@/lib/landscapes";

export const JACKET_RATIO = 2 / 3;
// Alternate subjects without randomizing the wall on refresh.
const displayOrder = [
  "alps",
  "fox",
  "peyto",
  "starlake",
  "stag",
  "spring-fuji",
  "iceberg",
  "puffin",
  "fanal",
  "amber",
  "owl",
  "aurora",
] as const satisfies readonly Landscape[];
export const jacketSrc = (index: number) =>
  landscapeUrl(displayOrder[index % displayOrder.length]);
export const jacketKind = {
  book: "藏书",
  note: "手记",
  plate: "图版",
} as const;
