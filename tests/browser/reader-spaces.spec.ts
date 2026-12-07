import { expect, test } from "@playwright/test";

for (const width of [2048, 1440, 390]) {
  test(`first paint has a corridor even before hydration at ${width}px`, async ({
    browser,
    baseURL,
  }) => {
    const ctx = await browser.newContext({
      baseURL,
      viewport: { width, height: 850 },
      javaScriptEnabled: false,
    });
    try {
      const page = await ctx.newPage();
      await page.goto("/");
      const poster = page.locator(".hall-poster img");
      await expect(poster).toBeVisible();
      await expect(page.locator(".night-hall")).toHaveAttribute(
        "data-phase",
        "boot",
      );
      const image = await poster.evaluate((el) => ({
        src: (el as HTMLImageElement).currentSrc,
        width: (el as HTMLImageElement).naturalWidth,
      }));
      expect(image.src).toContain(
        width > 1440
          ? "entrance-desktop-wide"
          : width > 720
            ? "entrance-desktop"
            : "entrance-mobile",
      );
      expect(image.width).toBeGreaterThanOrEqual(width);
      await expect(page.locator("body > .foot")).toBeHidden();
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBeLessThanOrEqual(851);
    } finally {
      await ctx.close();
    }
  });
}

test("bookcase and private notebook work on desktop and mobile", async ({
  page,
  baseURL,
}) => {
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { Origin: baseURL! },
    data: {
      name: "林间",
      email: `spaces-${Date.now()}@example.test`,
      password: "local-spaces-test",
    },
  });
  expect(signup.ok()).toBeTruthy();
  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "林间的书房" })).toBeVisible();
  await expect(page.getByText("书架还是空的。")).toBeVisible();
  await page.getByRole("link", { name: "装订新书", exact: true }).click();
  await page.getByLabel("书名", { exact: true }).fill("山川手记");
  await page.getByRole("button", { name: "创建书籍" }).click();
  await expect(page.getByRole("heading", { name: "山川手记" })).toBeVisible();
  await page.goto("/library");
  await page.getByRole("button", { name: "写笔记", exact: true }).click();
  await expect(page.getByLabel("笔记标题")).toBeVisible();
  await page.goto("/library/clippings");
  await expect(page.getByText(/还没有摘句/)).toBeVisible();
  for (const [body, source] of [
    ["行到水穷处，坐看云起时。", "王维《终南别业》"],
    ["江流天地外，山色有无中。", "王维《汉江临泛》"],
  ]) {
    const form = page.locator(".clip-compose");
    await form.getByLabel("句子", { exact: true }).fill(body);
    await form.getByLabel(/出处/).fill(source);
    await form.getByRole("button", { name: "存下这句" }).click();
    await expect(page.getByRole("blockquote").filter({ hasText: body })).toBeVisible();
  }
  const checkRoomChrome = async (width: number) => {
    const credit = page.getByRole("link", { name: "查看背景摄影署名" });
    await expect(credit).toBeVisible();
    await expect(
      page.locator(".space-cover").getByText("摄影署名", { exact: false }),
    ).toHaveCount(0);
    const search = page
      .locator(".topbar")
      .getByRole("button", { name: "搜索笔记、书和句子" });
    if (width > 960) {
      await expect(search).toBeVisible();
      const size = await search.boundingBox();
      expect(size?.width).toBeGreaterThan(180);
      expect(size?.height).toBeGreaterThanOrEqual(44);
      await search.click();
      await expect(
        page.getByRole("searchbox", { name: "搜索书籍与笔记" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
    } else {
      await expect(search).toBeHidden();
      await expect(
        page
          .getByRole("navigation", { name: "快捷导航" })
          .getByRole("button", { name: "搜索", exact: true }),
      ).toBeVisible();
    }
  };
  for (const width of [1440, 990, 390]) {
    await page.setViewportSize({ width, height: width > 720 ? 900 : 844 });
    await page.goto("/library");
    await page.evaluate(() => document.fonts.ready);
    await expect(
      page.getByRole("link", { name: "翻开《山川手记》" }),
    ).toBeVisible();
    await checkRoomChrome(width);
    const horizontalOverflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(await horizontalOverflow()).toBe(false);
    if (process.env.ROOM_PREVIEWS)
      await page.screenshot({
        path: `dist-temp/study-${width}.png`,
        fullPage: true,
      });
    await page.getByRole("button", { name: "目录", exact: true }).click();
    await expect(page.locator(".edition-list")).toBeVisible();
    await page.getByRole("button", { name: "书架", exact: true }).click();
    await page.getByRole("link", { name: "摘一句", exact: true }).click();
    await expect(page.getByRole("blockquote")).toHaveCount(2);
    await checkRoomChrome(width);
    expect(await horizontalOverflow()).toBe(false);
    if (width < 720)
      await expect(
        page
          .getByRole("navigation", { name: "快捷导航" })
          .getByRole("link", { name: "摘抄", exact: true }),
      ).toHaveAttribute("aria-current", "page");
    await page.evaluate(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    if (process.env.ROOM_PREVIEWS)
      await page.screenshot({
        path: `dist-temp/notebook-${width}.png`,
        fullPage: true,
      });
    await page.getByRole("button", { name: "编辑摘抄" }).first().click();
    const edit = page.locator(".clipping-card form");
    await expect(edit.getByLabel("句子")).toHaveValue(
      "江流天地外，山色有无中。",
    );
    await edit.getByRole("button", { name: "取消" }).click();
  }
  const cancelAndDelete = async (label: string) => {
    const trigger = page
      .getByRole("button", { name: label, exact: true })
      .first();
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "取消" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await trigger.click();
    await dialog.getByRole("button", { name: "确认删除" }).click();
    await expect(dialog).toHaveCount(0);
  };
  await cancelAndDelete("删除摘句");
  await expect(page.getByRole("blockquote")).toHaveCount(1);
  await page.goto("/library");
  await cancelAndDelete("删除笔记");
  await expect(page.locator(".recent-note-row")).toHaveCount(0);
  const books = await page.locator(".edition-item").count();
  await cancelAndDelete("删除书籍");
  await expect(page.locator(".edition-item")).toHaveCount(books - 1);
  await page.reload();
  await expect(page.locator(".edition-item")).toHaveCount(books - 1);
});
