import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderMarkdown } from "@/lib/markdown";
describe("safe reading and preview", () => {
  it("drops embedded HTML and disallowed link schemes", () => {
    const html = renderToStaticMarkup(
      renderMarkdown(
        "<script>bad()</script>\n\n![alt](javascript:bad)\n\n[link](javascript:bad)",
      ).body,
    );
    expect(html).not.toMatch(/<script|javascript:/i);
  });
  it("provides stable unique anchors and highlights fenced code", () => {
    const result = renderMarkdown(
      "## 同名\n\n## 同名\n\n```js\nconst x = 1;\n```",
    );
    expect(result.headings.map((h) => h.id)).toEqual([
      "section-1",
      "section-2",
    ]);
    expect(renderToStaticMarkup(result.body)).toContain("hljs-keyword");
  });
  it("only upgrades local media image references to playable video", () => {
    const html = renderToStaticMarkup(
      renderMarkdown("![片段](/api/media/abc12345.mp4)").body,
    );
    expect(html).toContain("<video");
    expect(html).toContain("controls");
  });
});
