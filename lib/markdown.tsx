import "server-only";
import { unified } from "unified";
import parse from "remark-parse";
import gfm from "remark-gfm";
import toHast from "remark-rehype";
import sanitize from "rehype-sanitize";
import highlight from "rehype-highlight";
import { visit } from "unist-util-visit";
import { toString } from "hast-util-to-string";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
const processor = unified()
  .use(parse)
  .use(gfm)
  .use(toHast)
  .use(sanitize)
  .use(highlight, { detect: false });
export function renderMarkdown(source: string) {
  const tree = processor.runSync(processor.parse(source));
  const headings: { id: string; title: string }[] = [];
  visit(tree, "element", (el) => {
    if (/^h[1-6]$/.test(el.tagName)) {
      const id = `section-${headings.length + 1}`;
      el.properties.id = id;
      headings.push({ id, title: toString(el) });
    }
    if (el.tagName === "img") {
      const src = String(el.properties.src ?? "");
      if (/^\/api\/media\/[A-Za-z0-9]+\.(mp4|webm)$/.test(src)) {
        el.tagName = "video";
        el.properties = { src, controls: true, preload: "metadata" };
      } else {
        el.properties.loading = "lazy";
        el.properties.referrerPolicy = "no-referrer";
      }
    }
  });
  return { headings, body: toJsxRuntime(tree, { Fragment, jsx, jsxs }) };
}
