import type { BookSummary } from "@/lib/dal/books";
export const plates = {
  regatta: {
    file: "regatta",
    height: 2893,
    title: "阿让特伊的帆船赛",
    english: "Regatta at Argenteuil",
    credit: "Auguste Renoir · 1874",
    alt: "淡蓝色的塞纳河上，几面白帆掠过草岸，岸边有人驻足。",
    spot: "白帆的倒影",
    observation: "河面的短笔触把白帆拆成了几道细碎的光。",
    x: 0.65,
    y: 0.62,
  },
  valley: {
    file: "valley",
    height: 2722,
    title: "优胜美地山谷",
    english: "Valley light",
    credit: "Albert Bierstadt · 1865",
    alt: "落日从两面山壁之间穿过，照亮谷底与河岸。",
    spot: "谷口的逆光",
    observation:
      "从最亮的谷口向两侧看。每一层山壁都比前一层更暗，画面的纵深就藏在这几次明暗变化里。",
    x: 0.71,
    y: 0.61,
  },
  carina: {
    file: "carina",
    height: 2372,
    title: "船底座星云",
    english: "Cosmic cliffs",
    credit: "NASA, ESA, CSA & STScI · 2022",
    alt: "橘色尘埃形成的山脊上方，蓝色星空散布着明亮的星点。",
    spot: "尘埃的边缘",
    observation:
      "沿着橙色与蓝色的分界线移动视线。这道看似坚实的山脊，是红外影像里发亮的气体与尘埃。",
    x: 0.56,
    y: 0.39,
  },
  canal: {
    file: "canal",
    height: 2794,
    title: "威尼斯大运河入口",
    english: "Water lines",
    credit: "Canaletto · Venice",
    alt: "威尼斯运河两岸的建筑、穹顶与水上往来的贡多拉。",
    spot: "水面的透视线",
    observation:
      "顺着两岸屋檐寻找远处的交点，再看小船的尺寸如何随距离缩小。运河本身就是一把透视尺。",
    x: 0.56,
    y: 0.64,
  },
} as const;
export type Plate = (typeof plates)[keyof typeof plates];
export function plateFor(book?: Pick<BookSummary, "coverStyle">) {
  return book?.coverStyle === "geometric"
    ? plates.carina
    : book?.coverStyle === "minimal"
      ? plates.canal
      : plates.valley;
}
export const fullPlate = (plate: Plate) => `/art/${plate.file}-4096.webp`;
