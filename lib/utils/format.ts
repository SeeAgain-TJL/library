const dateFmt = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "long",
  day: "numeric",
});
const shortFmt = new Intl.DateTimeFormat("zh-CN", {
  month: "short",
  day: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(d: Date | number | null | undefined): string {
  return d ? dateFmt.format(new Date(d)) : "";
}
export function formatShortDate(d: Date | number | null | undefined): string {
  return d ? shortFmt.format(new Date(d)) : "";
}
export function formatTime(d: Date | number | null | undefined): string {
  return d ? timeFmt.format(new Date(d)) : "";
}
export function toRoman(n: number): string {
  const map: [number, string][] = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let out = "";
  for (const [v, s] of map)
    while (n >= v) {
      out += s;
      n -= v;
    }
  return out;
}
