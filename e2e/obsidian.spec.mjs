import { test, expect } from "@playwright/test";

const frame = (page) =>
  page.locator("#earth").evaluate((canvas) => canvas.toDataURL());
const fits = async (page, width) => {
  await page.setViewportSize({ width, height: 915 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
};
test("sphere rotates, pauses, and respects the system motion preference", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator("#reportTitle")).toHaveText("example.com");
  const start = await frame(page);
  await expect.poll(async () => start !== (await frame(page))).toBe(true);
  await page.locator("#motion").click();
  await expect(page.locator("html")).toHaveAttribute("data-still", "");
  const paused = await frame(page);
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
      ),
  );
  expect((await frame(page)) === paused).toBeTruthy();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Animasyonları sürdür" }),
  ).toBeVisible();
  await page.locator("#motion").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#motion")).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-still", "");
  await expect(page.locator(".metric .value [aria-hidden]")).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        document.getAnimations().filter((a) => a.playState === "running")
          .length,
    ),
  ).toBe(0);
});
test("all report panels, navigation, settings and account fit small screens in both languages", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#reportTitle")).toBeVisible();
  for (const width of [
    320, 375, 390, 430, 550, 600, 760, 768, 820, 944, 1024, 1112, 1260, 1366,
    1440, 1920,
  ])
    await fits(page, width);
  for (const w of [320, 390]) {
    await fits(page, w);
    for (let tab = 0; tab < 8; tab++) {
      await page.locator("#tab" + tab).click();
      await expect(page.locator("article").first()).toBeVisible();
      await fits(page, w);
    }
    await page.locator("#options summary").click();
    await fits(page, w);
    await page.locator("#account").click();
    await expect(page.locator("dialog")).toBeVisible();
    await fits(page, w);
    await page.keyboard.press("Escape");
    for (const i of [1, 2, 0]) {
      await page.locator("#nav button").nth(i).click();
      await fits(page, w);
    }
    await page.locator("#lang").click();
  }
});
