// Keep this first group stable: legacy pattern covers are mapped within it.
export const jacketGroups = [
  {
    name: "山川",
    keys: [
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
    ],
  },
  {
    name: "四季",
    keys: [
      "spring-fuji",
      "morning-grove",
      "dolomites",
      "emerald",
      "lavender",
      "amber",
      "autumn",
      "boardwalk",
      "rose-ice",
      "alpine-hut",
      "aurora",
      "starlake",
    ],
  },
  {
    name: "动物",
    keys: [
      "fox",
      "stag",
      "owl",
      "puffin",
      "polar-bear",
      "kingfisher",
      "elephant",
      "snow-leopard",
      "squirrel",
      "penguin",
      "egret",
      "tiger",
    ],
  },
] as const;
export const landscapes = [
  ...jacketGroups[0].keys,
  ...jacketGroups[1].keys,
  ...jacketGroups[2].keys,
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
  "spring-fuji": "樱雪",
  "morning-grove": "春林",
  dolomites: "群峰",
  emerald: "翡翠湖",
  lavender: "薰衣草",
  amber: "鎏金湖",
  autumn: "秋山",
  boardwalk: "暮色栈桥",
  "rose-ice": "霞光冰河",
  "alpine-hut": "雪中小屋",
  aurora: "极光",
  starlake: "星河",
  fox: "赤狐",
  stag: "林间鹿",
  owl: "小鸮",
  puffin: "海鹦",
  "polar-bear": "北极熊",
  kingfisher: "翠鸟",
  elephant: "草原象",
  "snow-leopard": "雪豹",
  squirrel: "松鼠",
  penguin: "企鹅",
  egret: "晨鹭",
  tiger: "林中虎",
};
export const landscapeUrl = (key: Landscape) => `/art/landscapes/${key}.webp`;
export function naturalJacket(style: string, title: string): Landscape {
  const stored = landscapes.find((key) => key === style);
  if (stored) return stored;
  // A stable choice for books made before there was a photo picker.
  let hash = 0;
  for (const ch of `${style}:${title}`)
    hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  const original = jacketGroups[0].keys;
  return original[hash % original.length];
}
