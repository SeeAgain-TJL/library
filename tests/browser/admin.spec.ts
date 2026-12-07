import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";

test("only the operator can remove a private book or revoke a user", async ({
  page,
  browser,
  baseURL,
}) => {
  const temp = process.env.E2E_OPERATOR_SECRET!;
  const password = randomBytes(20).toString("hex");
  const reader = await browser.newPage({ baseURL });
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login/);
  const email = `reader${Date.now()}@example.test`;
  const signup = await reader.request.post("/api/auth/sign-up/email", {
    headers: { Origin: baseURL! },
    data: { name: "山雀", email, password },
  });
  expect(signup.ok()).toBeTruthy();
  const impersonate = await reader.request.post("/api/auth/update-user", {
    headers: { Origin: baseURL! },
    data: { username: "admin" },
  });
  expect(impersonate.ok()).toBeFalsy();
  await reader.goto("/admin");
  await expect(reader.locator(".curator")).toHaveCount(0);
  await reader.goto("/library/new");
  await reader.getByLabel("书名", { exact: true }).fill("六月山居");
  await reader.getByRole("button", { name: "创建书籍" }).click();
  await expect(reader.getByRole("heading", { name: "六月山居" })).toBeVisible();
  await page.locator("#reader-account").fill("admin");
  await page.locator("#reader-password").fill(temp);
  await page.getByRole("button", { name: "登录书房" }).click();
  await expect(page.getByRole("heading", { name: "管理后台" })).toBeVisible();
  await page.getByRole("button", { name: "修改管理员密码" }).click();
  await page.getByLabel("当前密码").fill(temp);
  await page.getByLabel("新密码", { exact: true }).fill(password);
  await page.getByLabel("确认新密码").fill(password);
  await page.getByRole("button", { name: "保存密码" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "管理后台" })).toBeVisible();
  await expect(
    page
      .locator("article")
      .filter({ hasText: "@admin" })
      .getByRole("button", { name: /删除/ }),
  ).toHaveCount(0);
  await page.getByRole("searchbox").fill(email);
  await page.getByRole("searchbox").press("Enter");
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).not.toContainText(email);
  await page.getByRole("button", { name: "查看山雀的书籍" }).click();
  await expect(page.getByText("六月山居")).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "删除书籍六月山居" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "永久删除" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "删除书籍六月山居" }).click();
  await dialog.getByRole("textbox").fill("删除");
  await dialog.getByRole("button", { name: "永久删除" }).click();
  await expect(page.getByText("暂无书籍")).toBeVisible();
  await reader.goto("/library");
  await expect(reader.getByText("书架还是空的。")).toBeVisible();
  await page
    .getByRole("navigation", { name: "管理分类" })
    .getByRole("button", { name: "用户管理" })
    .click();
  await page.getByRole("button", { name: "删除用户山雀" }).click();
  await dialog.getByRole("textbox").fill("删除");
  await dialog.getByRole("button", { name: "永久删除" }).click();
  await expect(page.locator(".curator").getByRole("status")).toContainText(
    "已删除用户",
  );
  await reader.goto("/library");
  await expect(reader).toHaveURL(/\/login/);
  await reader.close();
});
