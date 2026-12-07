import { plates } from "@/components/book/plates";
import { featuredVerse } from "@/components/clippings/featured";
import { JACKET_RATIO, jacketSrc, jacketKind } from "./jackets";
import type { Exhibit, PlateKey } from "./exhibits";

/** Paintings and uploaded covers, decoded once and shared by every card. */
export type Art = {
  mural?: HTMLImageElement;
  plates: Partial<Record<PlateKey, HTMLImageElement>>;
  covers: Map<string, HTMLImageElement>;
  jackets: Map<string, HTMLImageElement>;
};
type Ctx = CanvasRenderingContext2D;
type Painter = (c: Ctx, w: number, h: number, ex: Exhibit, art: Art) => void;

const SERIF = '"Noto Serif SC", "LXGW WenKai", "Songti SC", serif';
const KAI = '"LXGW WenKai", "Noto Serif SC", serif';
const LATIN = '"Instrument Serif", Georgia, serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const SANS = 'system-ui, "Microsoft YaHei", sans-serif';
const PAPER = "#f4eee2";
const CREAM = "#fbf3e2";
const INK = "#16201c";

function loadImage(src: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img.decode().then(
    () => img,
    () => null,
  );
}

export async function loadArt(exhibits: Exhibit[]): Promise<Art> {
  const keys = Object.keys(plates) as PlateKey[];
  const art: Art = { plates: {}, covers: new Map(), jackets: new Map() };
  await Promise.all([
    loadImage("/art/fuji-blue-hour.webp").then((image) => {
      if (image) art.mural = image;
    }),
    ...Array.from(
      new Set(exhibits.flatMap((ex, i) => (ex.cover ? [] : [jacketSrc(i)]))),
      async (src) => {
        const image = await loadImage(src);
        if (image) art.jackets.set(src, image);
      },
    ),
    ...keys.map(async (k) => {
      const img = await loadImage(`/art/${plates[k].file}-1400.webp`);
      if (img) art.plates[k] = img;
    }),
    ...exhibits
      .filter((e) => e.cover)
      .map(async (e) => {
        const img = await loadImage(e.cover!);
        if (img) art.covers.set(e.id, img);
      }),
  ]);
  return art;
}

/** Canvas only draws with faces that are already loaded, so request every glyph subset the cards will use. */
export async function loadFonts(exhibits: Exhibit[]) {
  const text =
    exhibits
      .map((e) =>
        [e.title, e.kicker, e.byline, e.line, e.body, ...e.entries].join(""),
      )
      .join("") +
    featuredVerse.body +
    featuredVerse.source +
    "目录第页册知识图书馆书房笔记图版馆藏索引走进去细部一二三四五六七八九十";
  const faces = [
    `600 40px "Noto Serif SC"`,
    `400 40px "LXGW WenKai"`,
    `400 40px "Instrument Serif"`,
    `italic 400 40px "Instrument Serif"`,
    `400 20px "IBM Plex Mono"`,
  ];
  const wait = new Promise((done) => setTimeout(done, 3000));
  await Promise.race([
    Promise.all(faces.map((f) => document.fonts.load(f, text).catch(() => []))),
    wait,
  ]);
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/** Crop an image to fill a box, centred on a focal point. */
function fill(
  c: Ctx,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  fx = 0.5,
  fy = 0.5,
  zoom = 1,
) {
  if (!img) {
    c.fillStyle = "#2a3433";
    c.fillRect(x, y, w, h);
    return;
  }
  const s = Math.max(w / img.width, h / img.height) * zoom;
  const sw = w / s,
    sh = h / s;
  const sx = clamp(img.width * fx - sw / 2, 0, img.width - sw);
  const sy = clamp(img.height * fy - sh / 2, 0, img.height - sh);
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/** Character-level wrapping that works for Chinese; the last kept line gets an ellipsis. */
function wrap(c: Ctx, text: string, maxW: number, maxLines: number) {
  const out: string[] = [];
  let line = "";
  for (const ch of Array.from(text.replace(/\s+/g, " ").trim())) {
    if (c.measureText(line + ch).width > maxW && line) {
      out.push(line);
      line = ch === " " ? "" : ch;
    } else line += ch;
  }
  if (line) out.push(line);
  if (out.length > maxLines) {
    out.length = maxLines;
    out[maxLines - 1] = out[maxLines - 1].replace(/.$/u, "…");
  }
  return out;
}

function type(
  c: Ctx,
  str: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = "left",
) {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(str, x, y);
}

function para(
  c: Ctx,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lh: number,
  maxLines: number,
  font: string,
  color: string,
) {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = "left";
  const rows = wrap(c, text, maxW, maxLines);
  rows.forEach((r, i) => c.fillText(r, x, y + i * lh));
  return y + rows.length * lh;
}

/** A tiny site header, so each card reads like a live page rather than a flat swatch. */
function chrome(c: Ctx, w: number, k: number, dark: boolean, label: string) {
  const ink = dark ? "rgba(255,248,232,.88)" : "rgba(22,32,28,.82)";
  c.fillStyle = ink;
  c.beginPath();
  c.arc(20 * k, 19 * k, 4.5 * k, 0, Math.PI * 2);
  c.fill();
  type(c, label, 30 * k, 23 * k, `600 ${11 * k}px ${SANS}`, ink);
  ["书房", "笔记", "图版"].forEach((t, i) =>
    type(c, t, w - (150 - i * 34) * k, 23 * k, `${10 * k}px ${SANS}`, ink),
  );
  c.strokeStyle = ink;
  c.lineWidth = 1.2 * k;
  c.beginPath();
  c.roundRect(w - 46 * k, 10 * k, 32 * k, 18 * k, 9 * k);
  c.stroke();
}

function shade(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  from: string,
  to: string,
) {
  const g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
}

function seed(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Largest size (up to `size`) at which one line of text fits. */
function fit(
  c: Ctx,
  text: string,
  maxW: number,
  size: number,
  family: string,
  weight = 600,
) {
  c.font = `${weight} ${size}px ${family}`;
  const w = c.measureText(text).width;
  return w > maxW ? Math.floor((size * maxW) / w) : size;
}

function tint(
  c: Ctx,
  color: string,
  alpha: number,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
  c.restore();
}

function clipFill(c: Ctx, path: () => void, draw: () => void) {
  c.save();
  c.beginPath();
  path();
  c.clip();
  draw();
  c.restore();
}

const bookSpread: Painter = (c, w, h, ex, art) => {
  const k = w / 512;
  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);
  const lw = w * 0.42;
  const cover = art.covers.get(ex.id);
  if (cover) fill(c, cover, 0, 0, lw, h);
  else {
    fill(c, art.plates[ex.art], 0, 0, lw, h, 0.35, 0.5, 1.4);
    tint(c, ex.color, 0.6, 0, 0, lw, h);
  }
  shade(c, 0, h * 0.4, lw, h * 0.6, "rgba(0,0,0,0)", "rgba(0,0,0,.5)");
  type(
    c,
    "THE LIVING LIBRARY",
    18 * k,
    30 * k,
    `${9 * k}px ${MONO}`,
    "rgba(255,248,232,.8)",
  );
  const size = fit(c, ex.title, lw - 36 * k, 32 * k, SERIF);
  type(c, ex.title, 18 * k, h - 46 * k, `600 ${size}px ${SERIF}`, CREAM);
  type(
    c,
    ex.byline,
    18 * k,
    h - 20 * k,
    `${10 * k}px ${SANS}`,
    "rgba(255,248,232,.78)",
  );
  const paperLight = c.createLinearGradient(lw, 0, w, 0);
  paperLight.addColorStop(0, "#94806755");
  paperLight.addColorStop(0.15, "#fffaf158");
  paperLight.addColorStop(0.78, "#fffaf100");
  paperLight.addColorStop(1, "#9d87602b");
  c.fillStyle = paperLight;
  c.fillRect(lw, 0, w - lw, h);
  for (let edge = 1; edge < 5; edge++) {
    tint(c, edge % 2 ? "#87775b" : "#fffbf3", 0.67, w - edge * k, 0, k, h);
    tint(c, edge % 2 ? "#87775b" : "#fffbf3", 0.6, lw, h - edge * k, w - lw, k);
  }
  const g = c.createLinearGradient(lw, 0, lw + 26 * k, 0);
  g.addColorStop(0, "rgba(0,0,0,.2)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(lw, 0, 26 * k, h);
  const x = lw + 30 * k;
  const rw = w - x - 24 * k;
  type(c, "目　录", x, 44 * k, `600 ${15 * k}px ${SERIF}`, INK);
  type(
    c,
    "CONTENTS",
    w - 24 * k,
    44 * k,
    `${9 * k}px ${MONO}`,
    "#8a8577",
    "right",
  );
  c.fillStyle = INK;
  c.fillRect(x, 56 * k, rw, 1.2 * k);
  const list = ex.entries;
  list.slice(0, 3).forEach((t, i) => {
    const y = 86 * k + i * 36 * k;
    type(
      c,
      String(i + 1).padStart(2, "0"),
      x,
      y,
      `${10 * k}px ${MONO}`,
      ex.color,
    );
    c.font = `400 ${14 * k}px ${SERIF}`;
    type(
      c,
      wrap(c, t, rw - 30 * k, 1)[0] ?? "",
      x + 26 * k,
      y,
      `400 ${14 * k}px ${SERIF}`,
      INK,
    );

    tint(c, INK, 0.12, x, y + 13 * k, rw, k);
  });
  para(
    c,
    ex.line,
    x,
    h - 50 * k,
    rw,
    16 * k,
    2,
    `${10.5 * k}px ${KAI}`,
    "#5d6660",
  );
};

const bookPoster: Painter = (c, w, h, ex, art) => {
  const k = w / 512;
  fill(c, art.plates[ex.art], 0, 0, w, h, 0.62, 0.45, 1.2);
  shade(c, 0, 0, w, h * 0.3, "rgba(0,0,0,.5)", "rgba(0,0,0,0)");
  shade(c, 0, h * 0.35, w, h * 0.65, "rgba(0,0,0,0)", "rgba(0,0,0,.75)");
  chrome(c, w, k, true, "知识图书馆");
  type(
    c,
    ex.kicker,
    22 * k,
    h - 96 * k,
    `${10 * k}px ${MONO}`,
    "rgba(255,248,232,.8)",
  );
  const size = fit(c, ex.title, w * 0.62, 50 * k, SERIF);
  type(c, ex.title, 20 * k, h - 46 * k, `600 ${size}px ${SERIF}`, CREAM);
  c.fillStyle = "#ffdb76";
  c.fillRect(22 * k, h - 30 * k, 54 * k, 3 * k);
  c.strokeStyle = CREAM;
  c.lineWidth = 1.2 * k;
  c.beginPath();
  c.roundRect(w - 116 * k, h - 56 * k, 94 * k, 28 * k, 14 * k);
  c.stroke();
  type(
    c,
    "走进去 →",
    w - 69 * k,
    h - 37 * k,
    `${11 * k}px ${SANS}`,
    CREAM,
    "center",
  );
};

const bookCover: Painter = (c, w, h, ex, art) => {
  const k = w / 512;
  const rnd = seed(ex.id);
  c.fillStyle = ex.color;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++)
    tint(
      c,
      "#fff5dc",
      0.05 + rnd() * 0.06,
      rnd() * w,
      rnd() * h,
      1.4 * k,
      1.4 * k,
    );
  c.strokeStyle = "rgba(255,240,210,.5)";
  c.lineWidth = 1.2 * k;
  c.strokeRect(14 * k, 14 * k, w - 28 * k, h - 28 * k);
  c.strokeRect(19 * k, 19 * k, w - 38 * k, h - 38 * k);
  const r = h * 0.27,
    cx = w * 0.72,
    cy = h * 0.5;
  clipFill(
    c,
    () => c.arc(cx, cy, r, 0, Math.PI * 2),
    () =>
      fill(c, art.plates[ex.art], cx - r, cy - r, 2 * r, 2 * r, 0.55, 0.5, 1.7),
  );
  c.beginPath();
  c.arc(cx, cy, r + 6 * k, 0, Math.PI * 2);
  c.stroke();
  const size = fit(c, ex.title, w * 0.42, 36 * k, SERIF);
  type(c, ex.title, 46 * k, h * 0.5, `600 ${size}px ${SERIF}`, CREAM);
  type(
    c,
    `${ex.byline} 著`,
    46 * k,
    h * 0.5 + 30 * k,
    `${11 * k}px ${SANS}`,
    "rgba(255,240,210,.78)",
  );
  type(
    c,
    ex.kicker,
    46 * k,
    h - 42 * k,
    `${9 * k}px ${MONO}`,
    "rgba(255,240,210,.6)",
  );
};

const PALETTE = [
  "#f28c28",
  "#c8402a",
  "#efe5d0",
  "#f3c6c8",
  "#ffdb76",
  "#6ca6ce",
  "#1f3a30",
  "#151515",
];
const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (
    ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 150
  );
};

const glyph: Painter = (c, w, h, ex) => {
  const k = w / 512;
  const bg = PALETTE[Math.floor(seed(ex.id + "g")() * PALETTE.length)];
  const fg = light(bg) ? INK : CREAM;
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  type(
    c,
    Array.from(ex.title)[0] ?? "书",
    -12 * k,
    h * 1.02,
    `600 ${h * 0.98}px ${SERIF}`,
    fg,
  );
  chrome(c, w, k, !light(bg), "知识图书馆");
  const x = w * 0.6;
  type(c, ex.kicker, x, h * 0.5, `${9 * k}px ${MONO}`, fg);
  const after = para(
    c,
    ex.title,
    x,
    h * 0.5 + 30 * k,
    w - x - 20 * k,
    24 * k,
    2,
    `600 ${19 * k}px ${SERIF}`,
    fg,
  );
  para(
    c,
    ex.line,
    x,
    after + 6 * k,
    w - x - 20 * k,
    15 * k,
    3,
    `${10 * k}px ${KAI}`,
    fg,
  );
};

const noteArticle: Painter = (c, w, h, ex, art) => {
  const k = w / 512;
  c.fillStyle = "#fbf7ee";
  c.fillRect(0, 0, w, h);
  chrome(c, w, k, false, "知识图书馆");
  tint(c, INK, 0.1, 16 * k, 34 * k, w - 32 * k, k);
  type(c, ex.kicker, 22 * k, 62 * k, `600 ${10 * k}px ${SANS}`, ex.color);
  const after = para(
    c,
    ex.title,
    22 * k,
    94 * k,
    w * 0.54,
    30 * k,
    2,
    `600 ${25 * k}px ${SERIF}`,
    INK,
  );
  const rows = Math.max(1, Math.floor((h - after - 34 * k) / (17 * k)));
  para(
    c,
    ex.body,
    22 * k,
    after + 8 * k,
    w * 0.54,
    17 * k,
    rows,
    `${11 * k}px ${KAI}`,
    "#4c5751",
  );
  const ix = w * 0.64,
    iw = w - ix - 18 * k;
  clipFill(
    c,
    () => c.roundRect(ix, 50 * k, iw, h - 96 * k, 6 * k),
    () =>
      fill(c, art.plates[ex.art], ix, 50 * k, iw, h - 96 * k, 0.7, 0.55, 1.3),
  );
  type(c, ex.byline, ix, h - 24 * k, `${9.5 * k}px ${SANS}`, "#7d8580");
  type(
    c,
    "p. 12",
    w - 18 * k,
    h - 24 * k,
    `${9 * k}px ${MONO}`,
    "#7d8580",
    "right",
  );
};

const noteDark: Painter = (c, w, h, ex, art) => {
  const k = w / 512;
  c.fillStyle = "#101315";
  c.fillRect(0, 0, w, h);
  chrome(c, w, k, true, "FIELD NOTES");
  c.fillStyle = "#ffdb76";
  c.fillRect(40 * k, 60 * k, 28 * k, 3 * k);
  const after = para(
    c,
    ex.title,
    40 * k,
    104 * k,
    w * 0.5,
    34 * k,
    2,
    `600 ${27 * k}px ${SERIF}`,
    CREAM,
  );
  para(
    c,
    ex.line,
    40 * k,
    after + 10 * k,
    w * 0.48,
    17 * k,
    3,
    `${11 * k}px ${KAI}`,
    "rgba(251,243,226,.62)",
  );
  type(c, "READ →", 40 * k, h - 26 * k, `${10 * k}px ${MONO}`, "#ffdb76");
  const ax = w * 0.62,
    aw = w - ax - 26 * k,
    ay = 48 * k,
    ah = h - 72 * k;
  clipFill(
    c,
    () => {
      c.moveTo(ax, ay + ah);
      c.lineTo(ax, ay + aw / 2);
      c.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0);
      c.lineTo(ax + aw, ay + ah);
      c.closePath();
    },
    () => fill(c, art.plates[ex.art], ax, ay, aw, ah, 0.45, 0.5, 1.5),
  );
};

const plateMuseum: Painter = (c, w, h, ex, art) => {
  const k = w / 512;
  fill(c, art.plates[ex.art], 0, 0, w, h);
  shade(c, 0, 0, w, 52 * k, "rgba(0,0,0,.42)", "rgba(0,0,0,0)");
  chrome(c, w, k, true, "图版馆");
  shade(c, 0, h * 0.55, w, h * 0.45, "rgba(0,0,0,0)", "rgba(0,0,0,.66)");
  type(c, ex.title, 22 * k, h - 50 * k, `600 ${24 * k}px ${SERIF}`, CREAM);
  type(
    c,
    ex.english,
    22 * k,
    h - 24 * k,
    `italic ${16 * k}px ${LATIN}`,
    "rgba(251,243,226,.82)",
  );
  type(
    c,
    ex.byline,
    w - 22 * k,
    h - 24 * k,
    `${9 * k}px ${MONO}`,
    "rgba(251,243,226,.7)",
    "right",
  );
};

const plateDetail: Painter = (c, w, h, ex, art) => {
  const k = w / 512;
  const p = plates[ex.art];
  fill(c, art.plates[ex.art], 0, 0, w, h, p.x, p.y, 2.6);
  c.strokeStyle = "#ffdb76";
  c.lineWidth = 2 * k;
  c.beginPath();
  c.arc(w / 2, h / 2, 34 * k, 0, Math.PI * 2);
  c.stroke();
  c.font = `${11 * k}px ${SERIF}`;
  const tw = c.measureText(p.spot).width + 24 * k;
  c.fillStyle = "rgba(16,19,21,.8)";
  c.beginPath();
  c.roundRect(w / 2 + 44 * k, h / 2 - 14 * k, tw, 28 * k, 14 * k);
  c.fill();
  type(c, p.spot, w / 2 + 56 * k, h / 2 + 4 * k, `${11 * k}px ${SERIF}`, CREAM);
  type(c, "DETAIL × 2.6", 20 * k, 30 * k, `${9 * k}px ${MONO}`, CREAM);
  type(c, ex.title, 20 * k, h - 20 * k, `600 ${13 * k}px ${SERIF}`, CREAM);
};

const plateSplit: Painter = (c, w, h, ex, art) => {
  const k = w / 512;
  const pw = w * 0.56;
  fill(c, art.plates[ex.art], 0, 0, pw, h, 0.5, 0.5, 1.05);
  c.fillStyle = "#efe6d6";
  c.fillRect(pw, 0, w - pw, h);
  const x = pw + 22 * k,
    rw = w - x - 20 * k;
  type(c, "PLATE", x, 36 * k, `${9 * k}px ${MONO}`, "#8a7f6c");
  const y = para(
    c,
    ex.english,
    x,
    76 * k,
    rw,
    30 * k,
    2,
    `italic ${29 * k}px ${LATIN}`,
    INK,
  );
  para(
    c,
    ex.body,
    x,
    y + 12 * k,
    rw,
    17 * k,
    5,
    `${11 * k}px ${KAI}`,
    "#4d5650",
  );
  type(c, ex.byline, x, h - 22 * k, `${8.5 * k}px ${MONO}`, "#8a7f6c");
};

function paintVerse(c: Ctx, w: number, h: number) {
  const k = w / 512;
  c.fillStyle = "#a34b2b";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#ffdb76";
  c.beginPath();
  c.arc(w * 0.8, h * 0.3, h * 0.19, 0, Math.PI * 2);
  c.fill();
  const [a, b] = featuredVerse.body.split("，");
  type(c, `${a}，`, 34 * k, h * 0.5, `${40 * k}px ${KAI}`, CREAM);
  type(c, b ?? "", 34 * k, h * 0.5 + 54 * k, `${40 * k}px ${KAI}`, CREAM);
  type(
    c,
    featuredVerse.source,
    36 * k,
    h - 26 * k,
    `${10 * k}px ${SANS}`,
    "rgba(251,243,226,.75)",
  );
}

function paintIndex(c: Ctx, w: number, h: number, exhibits: Exhibit[]) {
  const k = w / 512;
  c.fillStyle = "#1f3a30";
  c.fillRect(0, 0, w, h);
  type(c, "馆藏索引", 26 * k, 48 * k, `600 ${22 * k}px ${SERIF}`, CREAM);
  type(
    c,
    "INDEX",
    w - 26 * k,
    48 * k,
    `${9 * k}px ${MONO}`,
    "#ffdb76",
    "right",
  );
  tint(c, CREAM, 0.3, 26 * k, 62 * k, w - 52 * k, k);
  exhibits.slice(0, 8).forEach((e, i) => {
    const col = i < 4 ? 0 : 1;
    const x = 26 * k + col * (w / 2 - 14 * k);
    const y = 92 * k + (i % 4) * 26 * k;
    type(
      c,
      String(i + 1).padStart(2, "0"),
      x,
      y,
      `${9 * k}px ${MONO}`,
      "#ffdb76",
    );
    c.font = `${12 * k}px ${SERIF}`;
    type(
      c,
      wrap(c, e.title, w / 2 - 70 * k, 1)[0] ?? "",
      x + 24 * k,
      y,
      `${12 * k}px ${SERIF}`,
      CREAM,
    );
  });
}

const variants: Record<Exhibit["kind"], Painter[]> = {
  book: [bookSpread, bookPoster, bookCover, glyph],
  note: [noteArticle, noteDark, glyph],
  plate: [plateMuseum, plateDetail, plateSplit],
};

// Design in portrait space; Three.js maps the landscape atlas cell back onto the jacket.
function paintWallCover(
  c: Ctx,
  tileW: number,
  tileH: number,
  ex: Exhibit,
  art: Art,
  index: number,
) {
  const w = 320,
    h = w / JACKET_RATIO;
  c.scale(tileW / w, tileH / h);
  fill(
    c,
    art.covers.get(ex.id) ??
      art.jackets.get(jacketSrc(index)) ??
      art.plates[ex.art],
    0,
    0,
    w,
    h,
  );
  // Keep the horizon clear. Darken only the two type zones instead of tinting the whole photograph.
  shade(c, 0, 0, w, 116, "rgba(8,16,19,.68)", "rgba(8,16,19,0)");
  const dusk = c.createLinearGradient(0, h * 0.46, 0, h);
  dusk.addColorStop(0, "rgba(9,17,20,0)");
  dusk.addColorStop(0.55, "rgba(9,17,20,.54)");
  dusk.addColorStop(1, "rgba(6,13,17,.92)");
  c.fillStyle = dusk;
  c.fillRect(0, h * 0.46, w, h * 0.54);
  const hinge = c.createLinearGradient(0, 0, 15, 0);
  hinge.addColorStop(0, "#11170f70");
  hinge.addColorStop(0.47, "#19171177");
  hinge.addColorStop(0.6, "#fff6e62f");
  hinge.addColorStop(1, "#fff6df00");
  c.fillStyle = hinge;
  c.fillRect(0, 0, 15, h);
  const left = 27,
    right = w - 22,
    ink = "#fff9ec";
  type(c, jacketKind[ex.kind], left, 38, "600 16px " + SERIF, ink);
  type(
    c,
    String(index + 1).padStart(2, "0"),
    right,
    38,
    "15px " + MONO,
    ink,
    "right",
  );
  const field = right - left;
  let size = 39;
  c.font = "600 " + size + "px " + SERIF;
  // Fit short titles on one line; balance longer ones rather than orphaning a single glyph.
  const single = Math.floor(
    (size * field) / Math.max(1, c.measureText(ex.title).width),
  );
  if (single >= 30) size = Math.min(size, single);
  else size = Array.from(ex.title).length > 14 ? 28 : 36;
  const font = "600 " + size + "px " + SERIF;
  c.font = font;
  const targetWidth =
    single >= 30
      ? field
      : Math.min(
          field,
          Math.ceil(c.measureText(ex.title).width / 2) + size * 0.52,
        );
  const lines = wrap(c, ex.title, targetWidth, 2);
  lines.forEach((line, i) =>
    type(
      c,
      line,
      left,
      h - 66 - (lines.length - 1 - i) * size * 1.2,
      font,
      ink,
    ),
  );
  if (!ex.byline) return;
  tint(c, "#ecd8ae", 0.9, left, h - 47, 26, 2);
  const byFont = "15px " + KAI;
  c.font = byFont;
  type(
    c,
    wrap(c, ex.byline, right - left - 39, 1)[0] ?? "",
    left + 37,
    h - 40,
    byFont,
    "#f2eadb",
  );
}

export type Atlas = {
  canvas: HTMLCanvasElement;
  cols: number;
  rows: number;
  /** Exhibit index behind each tile; -1 for decorative tiles. */
  tiles: number[];
  wallTiles: { tile: number; ratio: number }[];
};

export const ATLAS_COLS = 8;

export function buildAtlas(
  exhibits: Exhibit[],
  art: Art,
  tileW: number,
): Atlas {
  const tileH = Math.round(tileW * 0.625);
  const jobs: { ex: number; paint: (c: Ctx) => void }[] = [
    { ex: -1, paint: (c) => paintVerse(c, tileW, tileH) },
    { ex: -1, paint: (c) => paintIndex(c, tileW, tileH, exhibits) },
  ];
  exhibits.forEach((ex, i) =>
    variants[ex.kind].forEach((p) =>
      jobs.push({ ex: i, paint: (c) => p(c, tileW, tileH, ex, art) }),
    ),
  );
  const wallTiles = exhibits.map((ex, index) => {
    const ratio = JACKET_RATIO;
    const tile = jobs.length;
    jobs.push({
      ex: index,
      paint: (c) => paintWallCover(c, tileW, tileH, ex, art, index),
    });
    return { tile, ratio };
  });
  const rows = Math.ceil(jobs.length / ATLAS_COLS);
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_COLS * tileW;
  canvas.height = rows * tileH;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#111";
  c.fillRect(0, 0, canvas.width, canvas.height);
  jobs.forEach((job, n) => {
    c.save();
    c.translate((n % ATLAS_COLS) * tileW, Math.floor(n / ATLAS_COLS) * tileH);
    c.beginPath();
    c.rect(0, 0, tileW, tileH);
    c.clip();
    job.paint(c);
    c.restore();
  });
  return {
    canvas,
    cols: ATLAS_COLS,
    rows,
    wallTiles,
    tiles: jobs.map((j) => j.ex),
  };
}

/** The large card brought in front of the wall. */
export function paintHero(ex: Exhibit, art: Art, w = 1600) {
  const h = Math.round(w * 0.625);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  if (ex.kind === "book") {
    const edge = Math.max(3, Math.round(w * 0.007));
    c.fillStyle = ex.color;
    c.fillRect(0, 0, w, h);
    c.translate(edge, edge);
    c.scale((w - edge * 2) / w, (h - edge * 2) / h);
  }
  variants[ex.kind][0](c, w, h, ex, art);
  return canvas;
}
