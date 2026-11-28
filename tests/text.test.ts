import { describe, expect, it } from "vitest";
import { countWords, escapeLike, excerpt } from "@/lib/utils/text";
import { slugify, SLUG_PATTERN } from "@/lib/utils/slug";

describe("text utilities", () => {
  it("slugify never returns an empty slug for Chinese titles", () => {
    expect(slugify("Kubernetes 入门")).toBe("kubernetes");
    const cn = slugify("网络安全");
    expect(cn).toMatch(/^vol-[a-z0-9]{6}$/);
    expect(SLUG_PATTERN.test(cn)).toBe(true);
  });

  it("counts CJK characters and Latin words", () => {
    expect(countWords("学习 Kubernetes 的 Pod")).toBe(5);
    expect(countWords("```js\nconst x = 1\n```\n你好")).toBe(2);
  });

  it("escapes LIKE wildcards", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  });

  it("builds excerpts from markdown", () => {
    expect(excerpt("# 标题\n\n**粗体** 与 [链接](https://x.y)")).toBe(
      "标题 粗体 与 链接",
    );
  });
});
