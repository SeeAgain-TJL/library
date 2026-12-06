import { expect, test } from "@playwright/test";

for (const skip of [false, true]) {
  test(`first visit ${skip ? "can skip" : "plays through"} the gallery corridor`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const hall = page.locator(".night-hall");
    await expect(hall).toHaveAttribute("data-phase", "intro", {
      timeout: 20000,
    });
    const skipButton = hall.getByRole("button", { name: /跳过/ });
    await expect(skipButton).toBeVisible();
    if (skip) await skipButton.click();
    await expect(hall).toHaveAttribute("data-phase", "hall", {
      timeout: 20000,
    });
    await expect(skipButton).toHaveCount(0);
    const title = hall.locator("#hall-title");
    await expect(hall).toHaveAttribute("data-open", "false");
    await expect(title).toBeHidden();
    const first = await title.getAttribute("aria-label");
    expect(first).toBeTruthy();
    await hall.getByRole("button", { name: "下一件展品" }).click();
    await expect(title).not.toHaveAttribute("aria-label", first!);
    await expect(title).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(hall).toHaveAttribute("data-open", "false");
    await expect(title).toBeHidden();
    await hall.getByRole("button", { name: /馆藏索引/ }).click();
    await hall
      .getByRole("navigation", { name: "展品索引" })
      .getByRole("button")
      .first()
      .click();
    await expect(title).toHaveAttribute("aria-label", first!);
    await expect(title).toBeVisible();
  });
}

test("reload replays the full corridor and lands on the closed wall", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const hall = page.locator(".night-hall");
  await hall.getByRole("button", { name: /跳过/ }).click();
  await expect(hall).toHaveAttribute("data-phase", "hall");
  await page.reload();
  await expect(hall).toHaveAttribute("data-phase", "intro", { timeout: 20000 });
  await expect(hall.getByRole("button", { name: /跳过/ })).toBeVisible();
  await expect(hall.getByText("山静，湖光起。", { exact: true })).toHaveCount(
    0,
  );
  await expect(hall).toHaveAttribute("data-phase", "hall", { timeout: 20000 });
  await expect(hall).toHaveAttribute("data-open", "false");
});

test("login and registration keep the landscape free of captions", async ({
  page,
}) => {
  await page.goto("/login");
  const card = page.locator(".grove-pass");
  const photo = card.getByRole("img", { name: /富士山/ });
  await expect(photo).toBeVisible();
  await expect(photo).toBeEmpty();
  await expect(
    card.getByRole("link", { name: /照片的署名与授权/ }),
  ).toHaveAttribute("href", "/art/fuji-blue-hour-credits.txt");
  await expect(card.getByText(/继续上次的阅读/)).toHaveCount(0);
  const login = await card.boundingBox();
  await card.getByRole("link", { name: "注册书房" }).click();
  await expect(card.getByLabel("确认密码")).toBeVisible();
  await expect(photo).toBeEmpty();
  expect(
    Math.abs((await card.boundingBox())!.height - login!.height),
  ).toBeLessThan(2);
});
