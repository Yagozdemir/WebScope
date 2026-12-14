import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
async function audit(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
    [],
  );
}
async function download(page, label) {
  const pending = page.waitForEvent("download", { timeout: 12000 });
  await page.getByRole("button", { name: label, exact: true }).click();
  const file = await pending;
  return readFile(await file.path());
}
test("responsive dashboard, themes, language, navigation and WCAG checks", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#reportTitle")).toHaveText("example.com");
  await audit(page);
  for (const width of [1440, 1024, 850, 768, 600, 390, 320]) {
    await page.setViewportSize({ width, height: 980 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if ([1440, 390].includes(width)) {
      await expect(page.locator(".metric .value [aria-hidden]")).toHaveCount(0);
      await page.screenshot({ path: "test-results/screen-" + width + ".png" });
    }
  }
  await page.locator("#lang").click();
  await page.locator("#theme").click();
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Website analysis");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await audit(page);
  for (const [i, s] of [
    "Page title",
    "IPv4",
    "Use",
    "Checked / found",
    "LCP",
  ].entries()) {
    await page.locator("#tab" + (i + 1)).click();
    await expect(page.locator("article")).toContainText(s);
  }
  await page.locator("#url").fill("http://127.0.0.1");
  await page.locator("#submit").click();
  await expect(page.locator("#message")).toContainText("blocked");
});
test("downloads real JSON and readable PDF", async ({ page }) => {
  await page.goto("/");
  const json = JSON.parse(await download(page, "JSON"));
  expect(json.url).toBe("https://example.com/");
  const bytes = await download(page, "PDF indir");
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBeGreaterThan(2);
  expect(json.analysis.issues[0].impact).toBeTruthy();
  await page.locator("#lang").click();
  const english = await download(page, "Download PDF");
  expect((await PDFDocument.load(english)).getPageCount()).toBeGreaterThan(2);
  if (process.env.WS_SAVE_PDF)
    await (
      await import("node:fs/promises")
    ).writeFile(process.env.WS_SAVE_PDF + ".en.pdf", english);
  expect(doc.getTitle()).toBe("WebScope");
  if (process.env.WS_SAVE_PDF)
    await (
      await import("node:fs/promises")
    ).writeFile(process.env.WS_SAVE_PDF, bytes);
});
test("live analysis, comparison, history, reopening, deletion and import", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#hint button").click();
  await expect(page.locator(".badge")).toHaveCount(0);
  await expect(page.locator("#reportTitle")).toHaveText("example.com");
  await expect(page.locator(".metric").first()).toContainText("200");
  if (process.env.WS_LIGHTHOUSE) {
    await page.locator("#tab5").click();
    await page
      .locator("input[type=file]")
      .setInputFiles(process.env.WS_LIGHTHOUSE);
    await expect(page.locator(".gauges")).toBeVisible();
  }
  await page.locator("#nav button").nth(1).click();
  await page.locator("#url").fill("example.com");
  await page.locator("#second").fill("example.org");
  await page.locator("#submit").click();
  await expect(page.locator("table")).toContainText("example.org");
  await expect(
    page.locator(".comparison-score .value [aria-hidden]"),
  ).toHaveCount(0);
  await page.screenshot({ path: "test-results/comparison.png" });
  await page.setViewportSize({ width: 320, height: 915 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 1280, height: 920 });
  await audit(page);
  await page.reload();
  await page.locator("#nav button").last().click();
  await expect(page.locator(".entry")).toHaveCount(3);
  await page.locator(".entry .open").nth(1).click();
  await expect(page.locator("#reportTitle")).toHaveText("example.org");
  await page.locator("#nav button").last().click();
  await page.locator(".entry button").last().click();
  await expect(page.locator(".entry")).toHaveCount(2);
  await page.locator("#nav button").nth(1).click();
  await page.locator(".chooser button").click();
  await expect(page.locator("table")).toContainText("example.com");
});

test("assessment, evidence, issue filters and language", async ({ page }) => {
  await page.goto("/");
  await page.locator(".calculation summary").click();
  await expect(page.locator(".calculation")).toContainText("Ağırlık");
  await page.locator(".scorecard button").click();
  await expect(page.locator(".finding[open]")).toContainText("Etkisi");
  await page.locator("article select").selectOption("2");
  await expect(page.locator(".finding").first()).toContainText("Düşük");
  await audit(page);
  await page.locator("#lang").click();
  await expect(page.locator(".finding[open]")).toContainText("Action");
  await page.locator("#tab7").click();
  await expect(page.locator("article")).toContainText("indirect signals");
  await page.locator("#tab5").click();
  await expect(page.locator(".lab-grid h4")).toHaveCount(2);
  await expect(page.locator(".lab-grid")).toContainText("Speed Index");
  await audit(page);
});
test("live analysis with limits, streamed progress, compact hero, local Chrome and trends", async ({
  page,
}) => {
  test.setTimeout(165000);
  await page.goto("/");
  await page.locator("#options summary").click();
  await page.locator("#depth").selectOption("2");
  await page.locator("#limit").selectOption("4");
  await page.locator("#hint button").click();
  await expect(page.locator("#stages progress")).toHaveCount(1);
  await expect(page.locator(".skeleton")).toBeVisible();
  await expect(page.locator("#hero")).toHaveClass(/busy/);
  await expect(page.locator("#hero")).toHaveClass(/compact/);
  const report = JSON.parse(await download(page, "JSON"));
  expect(report.links.depth).toBe(2);
  expect(report.links.limit).toBe(4);
  expect(report.analysis.score).toBeGreaterThanOrEqual(0);
  await expect(page.locator(".metric .value [aria-hidden]")).toHaveCount(0);
  await expect(page.locator(".metric .value").nth(1)).toHaveText(
    String(report.ttfb),
  );
  await expect(page.locator(".overall .ring strong")).toHaveText(
    String(report.analysis.score),
  );
  const phaseWidths = await page
    .locator(".phase i")
    .evaluateAll((nodes) => nodes.map((n) => parseFloat(n.style.width)));
  expect(phaseWidths.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 2);
  expect(
    await page
      .locator(".count progress")
      .evaluateAll((nodes) => nodes.reduce((sum, n) => sum + n.value, 0)),
  ).toBe(report.analysis.issues.length);
  await page.screenshot({ path: "test-results/compact.png" });
  await page.locator("#options button").click();
  await expect(page.locator("h1")).toBeVisible();
  await page.locator("#options button").click();
  await page.locator("#tab5").click();
  for (const device of ["mobile", "desktop"]) {
    await page.locator("#local-" + device).click();
    await expect(page.locator("#stages progress")).toHaveCount(1);
    await expect(page.locator("#local-" + device)).toBeEnabled({
      timeout: 70000,
    });
    await expect(page.locator("#message")).toBeEmpty({ timeout: 2000 });
    const json = JSON.parse(await download(page, "JSON"));
    expect(json.labs[device].device).toBe(device);
    expect(Object.keys(json.labs[device].metrics).sort()).toEqual([
      "CLS",
      "FCP",
      "LCP",
      "Speed Index",
      "TBT",
    ]);
  }
  await page.locator("#submit").click();
  await expect(page.locator("#stages")).toBeEmpty();
  await page.locator("#nav button").last().click();
  await expect(page.locator(".plot circle")).toHaveCount(2);
  await page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter((x) => x.effect?.getTiming().iterations === 1)
        .map((x) => x.finished.catch(() => {})),
    );
  });
  await page.screenshot({ path: "test-results/history.png", fullPage: true });
  await expect(page.locator(".plot .scale")).toContainText("ms");
  await page.locator("#trend-key").selectOption("LCP");
  await expect(page.locator(".plot")).toContainText("en az iki");
  await page.locator("#trend-key").selectOption("DNS");
  await expect(page.locator(".plot circle")).toHaveCount(2);
  await audit(page);
  await page.locator("#nav button").nth(1).click();
  await page.locator(".chooser button").click();
  await expect(page.locator(".comparison")).toContainText("Mobil · LCP");
  await expect(page.locator(".comparison")).toContainText("Masaüstü · TBT");
  await page.locator("#nav button").last().click();
  await page.locator(".entry .open").first().click();
  for (const width of [320, 390, 760, 1024]) {
    await page.setViewportSize({ width, height: 960 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
