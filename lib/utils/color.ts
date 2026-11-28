export const BOOK_PALETTE = [
  { name: "Oxblood", value: "#7a2e2a" },
  { name: "Ink", value: "#1f2f4a" },
  { name: "Forest", value: "#2f4a3a" },
  { name: "Ochre", value: "#b5832f" },
  { name: "Slate", value: "#4a5560" },
  { name: "Plum", value: "#5a3550" },
  { name: "Terracotta", value: "#b0583c" },
  { name: "Sage", value: "#8a9a7b" },
  { name: "Charcoal", value: "#2b2a28" },
  { name: "Ivory", value: "#e9e1cf" },
] as const;

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function channel(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const h = HEX_COLOR.test(hex) ? hex : "#7a2e2a";
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Ink or paper text colour for a given cover colour. */
export function coverTextColor(hex: string): string {
  return luminance(hex) > 0.42 ? "#1f1c17" : "#f6f1e7";
}
