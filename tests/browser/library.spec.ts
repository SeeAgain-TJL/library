import { expect, test } from "@playwright/test";
const origin = "http://127.0.0.1:10011";
test("responsive exhibit gallery, search and book opening", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hall = page.locator(".night-hall");
  await expect(hall).toHaveAttribute("data-phase", "hall");
  await expect(
    page.locator("#desk").getByRole("textbox", { name: "快记正文" }),
  ).toBeVisible();
  await expect(
    page.locator("#catalogue").getByRole("heading", { name: "最近的笔记" }),
  ).toBeVisible();
  await expect(hall.locator(".hall-backdrop")).toHaveCSS(
    "background-image",
    /-1400\.webp/,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  for (let i = 0; i < 3; i++)
    await hall.getByRole("button", { name: "下一件展品" }).click();
  await expect(hall.locator("#hall-title")).toHaveText("天体与尺度");
  await hall.getByRole("link", { name: /走进去/ }).click();
  await expect(page.getByRole("heading", { name: "天体与尺度" })).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await page.getByRole("searchbox", { name: "搜索书籍与笔记" }).fill("负形");
  await page
    .getByRole("dialog", { name: "搜索记录" })
    .getByRole("link", { name: /用负形画一扇窗/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "暂时忘记窗框" }),
  ).toBeVisible();
});

test("author writes, uploads, shares, retracts; another account cannot read private material", async ({
  page,
  browser,
}) => {
  const name = `reader_${Date.now().toString(36)}`,
    other = await browser.newContext({ baseURL: origin });
  const outsider = await other.newPage();
  await outsider.goto("/register");
  await outsider.getByLabel("邮箱或手机号").fill(name + "b@example.test");
  await outsider.locator('input[name="password"]').fill("only-for-local-tests");
  await outsider.getByLabel("确认密码").fill("only-for-local-tests");
  await outsider.getByRole("button", { name: /创建我的图书馆/ }).click();
  await expect(outsider).toHaveURL(/\/library$/);
  await page.goto("/register");
  await page.getByLabel("邮箱或手机号").fill(name + "@example.test");
  await page.locator('input[name="password"]').fill("only-for-local-tests");
  await page.getByLabel("确认密码").fill("only-for-local-tests");
  await page.getByRole("button", { name: /创建我的图书馆/ }).click();
  const profilePath = await page
    .getByRole("link", { name: /我的公开主页/ })
    .getAttribute("href");
  expect(profilePath).toMatch(/^\/u\/reader_[a-f0-9]{18}$/);
  await page.getByRole("link", { name: /装订新书/ }).click();
  await page.getByLabel("装帧图案").selectOption("arcade");
  await expect(page.locator(".proof .book-object")).toHaveAttribute(
    "data-style",
    "arcade",
  );
  await page.getByLabel("书名", { exact: true }).fill("私人观察簿");
  await page.getByLabel(/书籍链接名/).fill("journal");
  await page.getByRole("button", { name: "创建书籍" }).click();
  await expect(page.getByRole("heading", { name: "私人观察簿" })).toBeVisible();
  const manage = page.url(),
    publicPath = `${profilePath}/books/journal`;
  await page.goto("/library");
  await page.getByRole("link", { name: "翻开《私人观察簿》" }).click();
  await expect(page.getByRole("dialog")).toContainText("这本书还没有笔记。");
  await page.getByRole("button", { name: "合上预览" }).click();
  await page.getByRole("link", { name: "编辑《私人观察簿》" }).click();
  await expect(page).toHaveURL(manage);
  for (const path of [manage, publicPath]) {
    await outsider.goto(path);
    await expect(
      outsider.getByRole("heading", { name: "未找到藏品" }),
    ).toBeVisible();
    await expect(outsider.getByText("私人观察簿")).toHaveCount(0);
  }
  await page.getByRole("textbox", { name: "新章节名" }).fill("观察");
  await page.getByRole("button", { name: /新增章节/ }).click();
  await page.getByRole("button", { name: /写笔记/ }).click();
  await page.getByLabel("笔记标题").fill("露水笔记");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page
    .getByRole("textbox", { name: "正文", exact: true })
    .fill("## 清晨\n\n露水还没有散去。");
  const body = page.getByRole("textbox", { name: "正文", exact: true });
  await body.evaluate((node) => {
    const transfer = new DataTransfer();
    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    transfer.items.add(new File([png], "clipboard.png", { type: "image/png" }));
    const event = new ClipboardEvent("paste", {
      clipboardData: transfer,
      bubbles: true,
      cancelable: true,
    });
    node.dispatchEvent(event);
  });
  await expect(body).toHaveValue(/!\[笔记插图\]\(\/api\/media\//);
  await page.getByLabel("选择笔记附件").setInputFiles({
    name: "field.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
  });
  await page.getByRole("button", { name: "插入代码块" }).click();
  await expect(body).toHaveValue(/```ts\n\/\/ 在这里写代码\n```/);
  await page.getByRole("button", { name: "阅读预览" }).click();
  await expect(page.locator(".note-preview pre code")).toBeVisible();
  await expect(page.locator(".note-preview img")).toHaveCount(1);
  await page.getByRole("button", { name: "继续编辑" }).click();
  await expect(
    page.getByRole("textbox", { name: "正文", exact: true }),
  ).toHaveValue(/api\/media\//);
  const media = (
    await page.getByRole("textbox", { name: "正文", exact: true }).inputValue()
  ).match(/\/api\/media\/[\w.]+/)![0];
  await expect(
    page.getByRole("status").filter({ hasText: "已同步" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "正文", exact: true }),
  ).toHaveValue(/露水还没有散去/);
  await page.getByRole("button", { name: "阅读预览" }).click();
  await expect(page.getByRole("heading", { name: "清晨" })).toBeVisible();
  const editor = page.url(),
    note = editor.split("/").at(-2),
    read = publicPath + "/notes/" + note;
  await page.getByRole("button", { name: /返回《/ }).click();
  await page.getByText("编辑书籍、封面与公开范围").click();
  await page.getByLabel("可见范围").selectOption("public");
  await page.getByRole("button", { name: "保存装帧" }).click();
  await expect(page.getByText("书籍已保存")).toBeVisible();
  await outsider.goto(publicPath);
  await expect(
    outsider.getByRole("heading", { name: "私人观察簿" }),
  ).toBeVisible();
  await outsider.goto(read);
  await expect(
    outsider.getByRole("heading", { name: "未找到藏品" }),
  ).toBeVisible();
  expect((await outsider.request.get(media)).status()).toBe(404);
  await page.goto(editor);
  await page.getByRole("button", { name: /发布笔记/ }).click();
  await expect(page.getByRole("button", { name: "撤回为草稿" })).toBeVisible();
  await outsider.goto(read);
  await expect(outsider.getByRole("heading", { name: "清晨" })).toBeVisible();
  const asset = await outsider.request.get(media);
  expect(asset.status()).toBe(200);
  expect(asset.headers()["cache-control"]).toContain("no-store");
  await page.getByRole("button", { name: "撤回为草稿" }).click();
  await expect(page.getByRole("button", { name: /发布笔记/ })).toBeVisible();
  await outsider.reload();
  await expect(
    outsider.getByRole("heading", { name: "未找到藏品" }),
  ).toBeVisible();
  expect((await outsider.request.get(media)).status()).toBe(404);
  await page.goto("/library/settings");
  await page.getByRole("textbox", { name: "个人简介" }).fill("喜欢观察的读者");
  await page.getByRole("button", { name: "保存资料" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "个人资料已保存" }),
  ).toBeVisible();
  await outsider.goto(profilePath!);
  await expect(outsider.getByText(/喜欢观察的读者/)).toBeVisible();
  await page.getByRole("button", { name: "退出" }).click();
  await page.getByRole("link", { name: /登录/ }).click();
  await page.getByLabel("邮箱或手机号").fill(name + "@example.test");
  await page.getByLabel("密码", { exact: true }).fill("only-for-local-tests");
  await page.getByRole("button", { name: /登录书房/ }).click();
  await expect(
    page.getByRole("heading", { name: "新读者的书房" }),
  ).toBeVisible();
  await other.close();
});

test("the exhibit opens full-resolution art", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hall = page.locator(".night-hall");
  await expect(hall).toHaveAttribute("data-phase", "hall");
  const title = hall.locator("#hall-title");
  for (
    let i = 0;
    i < 12 && !(await title.getAttribute("aria-label"))?.includes("帆船赛");
    i++
  )
    await hall.getByRole("button", { name: "下一件展品" }).click();
  await expect(title).toContainText("帆船赛");
  await hall.getByRole("button", { name: "放大原图" }).click();
  const view = page.getByRole("dialog");
  await expect(view).toBeVisible();
  await expect
    .poll(() =>
      view.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(4096);
  await view.getByRole("button", { name: "原寸细看" }).click();
  await expect(view.getByRole("button", { name: "适应窗口" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await view.getByRole("button", { name: "适应窗口" }).click();
  await page.keyboard.press("Escape");
  await expect(view).toHaveCount(0);
});

// Both registration and sign-in must preserve which kind of clipping the reader opened.
test("mobile clipping, private collection and collecting the featured verse", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "快捷导航" })
    .getByRole("link", { name: "摘抄", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole("link", { name: /注册书房/ }).click();
  await expect(page).toHaveURL(/\/register\?next=/);
  const phone = "138" + String(Date.now()).slice(-8);
  const password = "local-clipping-reader";
  await page.getByLabel(/手机号/).fill(phone);
  await page.locator("#reader-password").fill(password);
  await page.getByLabel("确认密码").fill(password);
  await page.getByRole("button", { name: /创建我的图书馆/ }).click();
  await expect(page).toHaveURL(/\/library\/clippings$/);
  const form = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "存下这句" }) });
  const quote = "雨停以后，书页还留着潮气。";
  await form.getByLabel("句子").fill(quote);
  await form.getByRole("button", { name: "存下这句" }).click();
  await expect(page.getByRole("blockquote")).toHaveText(quote);
  await page.reload();
  await expect(page.getByRole("blockquote")).toHaveText(quote);
  await page.getByRole("button", { name: "编辑摘抄" }).click();
  const editing = page.getByRole("listitem");
  await editing.getByLabel(/出处/).fill("读书随记");
  await editing.getByRole("button", { name: "保存修改" }).click();
  await expect(editing.getByText("读书随记")).toBeVisible();
  await page.goto("/library");
  await expect(
    page.getByRole("heading", { name: "新读者的书房" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "摘一句", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/");
  await page.getByRole("button", { name: "查看帆船赛 4K 原图" }).click();
  await page.getByRole("link", { name: "收藏这句" }).click();
  await expect(page).toHaveURL(/\/library\/clippings\?from=verse$/);
  await expect(form.getByLabel("句子")).toHaveValue("潮平两岸阔，风正一帆悬。");
  await expect(form.getByLabel(/出处/)).toHaveValue("王湾《次北固山下》");
  await form.getByRole("button", { name: "存下这句" }).click();
  await expect(page.getByRole("blockquote")).toHaveCount(2);
  await page.goto("/");
  await page.getByRole("button", { name: "完整编辑器", exact: true }).click();
  await expect(page.getByLabel("笔记标题")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "正文", exact: true }),
  ).toHaveValue("");
  await page.goto("/library");
  await page.getByRole("button", { name: "退出" }).click();
  await page.goto("/");
  await page.getByRole("button", { name: "查看帆船赛 4K 原图" }).click();
  await page.getByRole("link", { name: "收藏这句" }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/login" &&
      url.searchParams.get("next") === "/library/clippings?from=verse",
  );
  await page.goto("/?q=" + encodeURIComponent("书页还留着潮气"));
  await expect(page.locator(".results-summary")).toContainText(
    "0 本书，0 篇笔记",
  );
});

test("book contents remain available from server-rendered search results", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: origin,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await ctx.newPage();
    await page.goto("/?q=" + encodeURIComponent("天体与尺度"));
    await page.getByRole("link", { name: "翻开《天体与尺度》" }).click();
    await expect(page.getByRole("heading", { name: "章节目录" })).toBeVisible();
    await page.getByRole("link", { name: /开始阅读/ }).click();
    await expect(page.locator("article h1")).toHaveText("给影子做一份日记");
  } finally {
    await ctx.close();
  }
});

test("the exhibit hall remains navigable at narrow widths", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hall = page.locator(".night-hall");
  await expect(hall).toHaveAttribute("data-phase", "hall");
  const title = hall.locator("#hall-title");
  for (
    let i = 0;
    i < 12 &&
    !(await title.getAttribute("aria-label"))?.includes("如何记录一株植物");
    i++
  )
    await hall.getByRole("button", { name: "下一件展品" }).click();
  await expect(title).toHaveText("如何记录一株植物");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("homepage capture carries guest text through login, survives a failed save, and binds private images to the saved note", async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#desk");
  const desk = page.locator("#desk");
  const body = desk.getByRole("textbox", { name: "快记正文" });
  await expect(page.locator(".night-hall")).toHaveAttribute(
    "data-phase",
    "hall",
  );
  await desk.scrollIntoViewIfNeeded();
  await body.fill("风速观测手记");
  await page.getByRole("button", { name: "登录保存" }).click();
  await page.getByRole("link", { name: /注册书房/ }).click();
  await expect(page).toHaveURL(/\/register\?next=/);
  await page.getByLabel(/手机号/).fill("139" + String(Date.now()).slice(-8));
  await page.locator("#reader-password").fill("local-studio-reader");
  await page.getByLabel("确认密码").fill("local-studio-reader");
  await page.getByRole("button", { name: /创建我的图书馆/ }).click();
  await expect(body).toHaveValue("风速观测手记");
  await desk.scrollIntoViewIfNeeded();
  await body.evaluate((node) => {
    const d = new DataTransfer();
    d.items.add(
      new File(
        [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])],
        "wind.png",
        { type: "image/png" },
      ),
    );
    node.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: d,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(body).toHaveValue(/api\/media\//);
  const text = await body.inputValue(),
    media = text.match(/\/api\/media\/[\w.]+/)![0];
  let interrupted = false;
  await page.route("**/*", (route) => {
    if (
      route.request().method() === "POST" &&
      route.request().headers()["next-action"]
    ) {
      interrupted = true;
      return route.abort();
    }
    return route.continue();
  });
  await page.getByRole("button", { name: "存下来" }).click();
  await expect(page.locator(".paper-message:visible")).not.toBeEmpty();
  await expect(body).toHaveValue(text);
  expect(interrupted).toBe(true);
  await page.unroute("**/*");
  await page.getByRole("button", { name: "存下来" }).click();
  await page.getByRole("link", { name: "继续编辑" }).click();
  await expect(
    page.getByRole("textbox", { name: "正文", exact: true }),
  ).toHaveValue(text);
  await expect((await page.request.get(media)).status()).toBe(200);
  const query = "/api/search?q=" + encodeURIComponent("风速观测手记");
  expect(
    (await (await page.request.get(query)).json()).items[0].href,
  ).toContain("/edit");
  await page.goto("/library");
  await page.getByRole("button", { name: "记一笔", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "随手记一笔" });
  await sheet.getByRole("button", { name: "摘句", exact: true }).click();
  await sheet.getByRole("textbox", { name: "摘句正文" }).fill("风从纸上经过");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "记一笔", exact: true }).click();
  await sheet.getByRole("button", { name: "摘句", exact: true }).click();
  await expect(sheet.getByRole("textbox", { name: "摘句正文" })).toHaveValue(
    "风从纸上经过",
  );
  await sheet.getByRole("button", { name: "存下来" }).click();
  await sheet.getByRole("link", { name: "查看摘句" }).click();
  await expect(page.getByRole("blockquote")).toHaveText("风从纸上经过");
  await page.keyboard.press("/");
  const finder = page.getByRole("dialog", { name: "搜索记录" });
  await finder.getByRole("searchbox").fill("风从纸上经过");
  await finder.getByRole("link", { name: /风从纸上经过/ }).click();
  await expect(page).toHaveURL(/clippings\?entry=/);
  const guest = await browser.newContext({ baseURL: origin });
  try {
    expect((await guest.request.get(media)).status()).toBe(404);
    expect((await (await guest.request.get(query)).json()).items).toEqual([]);
  } finally {
    await guest.close();
  }
});
test("exhibits expose real reading links for notes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hall = page.locator(".night-hall");
  await expect(hall).toHaveAttribute("data-phase", "hall");
  const title = hall.locator("#hall-title");
  for (
    let i = 0;
    i < 12 &&
    !(await title.getAttribute("aria-label"))?.includes("如何记录一株植物");
    i++
  )
    await hall.getByRole("button", { name: "下一件展品" }).click();
  await expect(title).toHaveText("如何记录一株植物");
  const note = hall.getByRole("link", { name: /走进去/ });
  const href = await note.getAttribute("href");
  await note.click();
  await expect(page).toHaveURL(new URL(href!, origin).href);
  await expect(page.locator("article h1")).toBeVisible();
});

test("the hall leads to the writing desk, public collection and recent notes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 830 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hall = page.locator(".night-hall");
  await expect(hall).toHaveAttribute("data-phase", "hall");
  await hall.getByRole("link", { name: "往下，写一笔" }).click();
  await expect(page).toHaveURL(/#desk$/);
  const desk = page.locator("#desk");
  await expect(
    desk.getByRole("heading", { name: /潮平两岸阔/ }),
  ).toBeInViewport();
  await expect(
    desk.getByRole("textbox", { name: "快记正文" }),
  ).toBeInViewport();
  const catalogue = page.locator("#catalogue");
  await expect(
    catalogue.getByRole("heading", { name: "公共馆藏" }),
  ).toBeVisible();
  await expect(
    catalogue.getByRole("link", { name: "阅读《如何记录一株植物》" }),
  ).toBeVisible();
  await catalogue.getByRole("button", { name: "目录", exact: true }).click();
  await expect(catalogue.locator(".arc-wall")).toHaveAttribute(
    "data-view",
    "list",
  );
  await hall.scrollIntoViewIfNeeded();
  const book = hall.getByRole("button", { name: /天体与尺度/ });
  await book.focus();
  await page.keyboard.press("Enter");
  await expect(hall.locator("#hall-title")).toHaveText("天体与尺度");
  await hall.getByRole("link", { name: /走进去/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL((url) => url.pathname.includes("/books/"));
  await page.setViewportSize({ width: 320, height: 710 });
  await expect(
    page
      .getByRole("navigation", { name: "快捷导航" })
      .getByRole("link", { name: "书房" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
