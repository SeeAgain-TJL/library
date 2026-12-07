/** Existing pattern names remain valid in storage; new choices use the photograph's own key. */
export const landscapes = [
  "alps",
  "cloud-pines",
  "peyto",
  "glacier",
  "dune",
  "iceberg",
  "pukaki",
  "huangshan",
  "fanal",
  "coast",
  "lake",
  "lagoon",
] as const;
export type Landscape = (typeof landscapes)[number];
export const landscapeNames: Record<Landscape, string> = {
  alps: "金色山巅",
  "cloud-pines": "云中松",
  peyto: "蓝湖",
  glacier: "冰川",
  dune: "沙丘",
  iceberg: "浮冰",
  pukaki: "晚霞",
  huangshan: "黄山",
  fanal: "雾林",
  coast: "落日海岸",
  lake: "雪原",
  lagoon: "冰湖",
};
export const landscapeUrl = (key: Landscape) => `/art/landscapes/${key}.webp`;
export function naturalJacket(style: string, title: string): Landscape {
  const stored = landscapes.find((key) => key === style);
  if (stored) return stored;
  // A stable choice for books made before there was a photo picker.
  let hash = 0;
  for (const ch of `${style}:${title}`)
    hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  return landscapes[hash % landscapes.length];
}
