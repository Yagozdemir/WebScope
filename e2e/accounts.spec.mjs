import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
const random = () => randomBytes(10).toString("hex");

test("bilingual account form, session rotation and deletion", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#account").click();
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  for (const width of [320, 390, 761, 900, 1100, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 1440)
      await page.screenshot({ path: "test-results/account.png" });
  }
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.map((x) => x.id)).toEqual([]);
  const user = random(),
    pass = random(),
    next = random();
  await page.locator("#auth-name").fill(user);
  await page.locator("#auth-password").fill(pass);
  await page.locator(".auth-form button").click();
  await expect(page.locator("#account")).toHaveText(user);
  await page.locator("#lang").click();
  await page.locator("#account").click();
  await page.getByRole("button", { name: "Change password" }).click();
  await page.locator("#auth-password").fill(pass);
  await page.locator("#auth-next").fill(next);
  await page.locator(".auth-form button").click();
  await expect(page.locator("dialog")).not.toBeVisible();
  await page.locator("#account").click();
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.locator("#auth-password").fill(next);
  await page.locator(".auth-form button").click();
  await expect(page.locator("#account")).toHaveText("Sign in");
});
test("live analysis is private across accounts and follows the owner to another browser", async ({
  page,
  browser,
  baseURL,
}) => {
  const owner = random(),
    other = random(),
    password = random();
  async function enter(p, name, register = true) {
    await p.goto(baseURL);
    await p.locator("#account").click();
    if (register)
      await p.getByRole("button", { name: "Hesap oluştur" }).click();
    await p.locator("#auth-name").fill(name);
    await p.locator("#auth-password").fill(password);
    await p.locator(".auth-form button").click();
    await expect(p.locator("#account")).toHaveText(name);
  }
  await enter(page, owner);
  await page.locator("#hint button").click();
  await expect(page.locator("#hero")).toHaveClass(/compact/);
  expect(
    await page.evaluate(() => localStorage.getItem("ws2-reports")),
  ).toBeNull();
  await page.locator("#account").click();
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expect(page.locator("#account")).toHaveText("Giriş yap");
  await enter(page, other);
  await page.locator("#nav button").last().click();
  await expect(page.locator(".entry")).toHaveCount(0);
  const separate = await browser.newPage();
  try {
    await enter(separate, owner, false);
    await separate.locator("#nav button").last().click();
    await expect(separate.locator(".entry")).toHaveCount(1);
    await separate.locator(".entry button").last().click();
    await expect(separate.locator(".entry")).toHaveCount(0);
    await separate.reload();
    await expect(separate.locator(".badge")).toBeVisible();
  } finally {
    await separate.close();
  }
});
