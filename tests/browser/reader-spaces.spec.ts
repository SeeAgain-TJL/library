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
  const picker = page.locator(".jacket-picker");
  for (const name of ["山川", "四季", "动物"]) {
    await picker.getByRole("button", { name, exact: true }).click();
    await expect(picker.locator(".jacket-options button")).toHaveCount(12);
  }
  await picker.getByRole("button", { name: "赤狐", exact: true }).click();
  await expect(page.locator(".proof .book-object")).toHaveAttribute(
    "data-style",
    "fox",
  );
  await page.getByRole("button", { name: "创建书籍" }).click();
  await expect(page.getByRole("heading", { name: "山川手记" })).toBeVisible();
  await page.reload();
  await expect(page.locator(".book-heading .book-object")).toHaveAttribute(
    "data-style",
    "fox",
  );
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
    await expect(
      page.getByRole("blockquote").filter({ hasText: body }),
    ).toBeVisible();
  }
  const checkRoomChrome = async (width: number) => {
    await expect(page.locator('a[href*="credits" i]')).toHaveCount(0);
    await expect(page.getByText(/摄影署名|封面来源|匿名摄影/)).toHaveCount(0);
    const search = page
      .locator(".topbar")
      .getByRole("button", { name: "搜索", exact: true });
    if (width > 960) {
      await expect(search).toBeVisible();
      await expect(search).toHaveText("搜索");
      const size = await search.boundingBox();
      expect(size?.width).toBeGreaterThan(180);
      expect(size?.height).toBeGreaterThanOrEqual(44);
      await search.click();
      await expect(
        page.getByRole("searchbox", { name: "搜索", exact: true }),
      ).toHaveAttribute("placeholder", "搜索");
      await expect(page.locator(".finder")).toHaveText("");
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
    await expect(page.locator(".rail-paging")).toHaveCount(0);
    await expect(page.locator(".quote-preview")).toContainText("江流天地外");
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
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "复制摘句" }).first().click();
  await expect(page.getByText("已复制", { exact: true })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll("\r\n", "\n")).toBe(
    "江流天地外，山色有无中。\n—— 王维《汉江临泛》",
  );
  await cancelAndDelete("删除摘句");
  await expect(page.getByRole("blockquote")).toHaveCount(1);
  await page.goto("/library");
  await page.getByRole("link", { name: "编辑个人资料" }).click();
  await expect(page.getByRole("button", { name: "保存资料" })).toBeDisabled();
  await page
    .getByLabel("上传公开头像")
    .setInputFiles("public/art/landscapes/fanal.webp");
  await expect(page.getByText("公开头像已更新")).toBeVisible();
  await page.getByLabel("昵称").fill("山岚");
  await page.getByLabel("个人简介").fill("周末读书，也去山里散步。");
  await expect(page.locator(".profile-id strong")).toHaveText("山岚");
  await page.getByRole("button", { name: "保存资料" }).click();
  await expect(page.getByText("个人资料已保存")).toBeVisible();
  await page.reload();
  await expect(page.locator(".profile-face img")).toHaveAttribute(
    "src",
    /^\/api\/media\//,
  );
  await expect(page.getByLabel("昵称")).toHaveValue("山岚");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    if (process.env.ROOM_PREVIEWS)
      await page.screenshot({
        path: `dist-temp/profile-${width}.png`,
        fullPage: true,
      });
  }
  await page.goto("/library");
  await cancelAndDelete("删除笔记");
  await expect(page.locator(".recent-note-row")).toHaveCount(0);
  const books = await page.locator(".edition-item").count();
  await cancelAndDelete("删除书籍");
  await expect(page.locator(".edition-item")).toHaveCount(books - 1);
  await page.reload();
  await expect(page.locator(".edition-item")).toHaveCount(books - 1);
});

test("manage an empty book from its cover through to deletion", async ({
  page,
  baseURL,
}) => {
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { Origin: baseURL! },
    data: {
      name: "山风",
      email: `draft-${Date.now()}@example.test`,
      password: "local-draft-test",
    },
  });
  expect(signup.ok()).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/library/new");
  await page.getByLabel("书名", { exact: true }).fill("风过山岗");
  await page
    .getByLabel("选择图片", { exact: true })
    .setInputFiles("public/art/landscapes/peyto.webp");
  await expect(page.locator(".proof .book-object")).toHaveAttribute(
    "data-style",
    "image",
  );
  await page.getByRole("button", { name: "创建书籍" }).click();
  const write = page.getByRole("button", { name: "写第一篇笔记" });
  await expect(write).toBeVisible();
  await expect(page.locator(".book-heading .book-object")).toHaveAttribute(
    "data-style",
    "image",
  );
  const manage = page.url();
  await page.goto("/library");
  await page.getByRole("link", { name: "翻开《风过山岗》" }).click();
  await page.getByRole("link", { name: "开始写作" }).click();
  await write.click();
  await expect(page.getByLabel("笔记标题")).toBeVisible();
  await page.goto(manage);
  await expect(page.locator(".chapter-note")).toHaveCount(1);
  await page.getByRole("button", { name: "改名", exact: true }).click();
  await page.getByLabel("章节新名称").fill("暮色");
  await page.getByRole("button", { name: "确认改名" }).click();
  await expect(page.getByRole("heading", { name: "暮色" })).toBeVisible();
  await page.getByRole("button", { name: "删除章节" }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await expect(write).toBeVisible();
  await page.getByText("编辑书籍、封面与公开范围").click();
  await page.getByRole("button", { name: "删除书籍" }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByText("书架还是空的。")).toBeVisible();
});
