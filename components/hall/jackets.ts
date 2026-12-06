/** The exhibition's removable dust jackets; never replace the work or its original plate. */
const landscapes = [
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

export const JACKET_RATIO = 2 / 3;
export const jacketSrc = (index: number) =>
  `/art/landscapes/${landscapes[index % landscapes.length]}.webp`;
export const jacketKind = {
  book: "藏书",
  note: "手记",
  plate: "图版",
} as const;
