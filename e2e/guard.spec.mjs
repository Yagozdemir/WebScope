import { test, expect } from "@playwright/test";
import { once } from "node:events";
import http from "node:http";
import puppeteer from "puppeteer-core";
import { openGateway } from "../lib/browser-network.mjs";
import { launchOptions, localMeasure } from "../lib/local.mjs";

test("browser network policy stops localhost navigation and nested resources", async () => {
  let reached = 0;
  const server = http.createServer((req, res) => {
    reached++;
    res.end("unexpected");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const target = "http://127.0.0.1:" + server.address().port;
  const control = new AbortController();
  const gateway = await openGateway(control);
  let browser;
  try {
    browser = await puppeteer.launch(launchOptions(gateway.port));
    const page = await browser.newPage();
    const result = await page.goto(target).catch(() => null);
    expect(!result || result.status() === 403).toBeTruthy();
    await page.setContent(
      '<img src="' +
        target +
        '/pixel"><iframe src="' +
        target +
        '/frame"></iframe>',
      { waitUntil: "load" },
    );
    expect(reached).toBe(0);
  } finally {
    control.abort();
    await browser?.close();
    server.close();
  }
});
test("live analysis cancels running Chrome and releases the exclusive slot", async () => {
  const control = new AbortController();
  const ready = Promise.withResolvers();
  const job = localMeasure("example.com", control.signal, {
    stage: (step) => {
      if (step === "mobile") ready.resolve();
    },
  });
  await Promise.race([ready.promise, job]);
  await expect(
    localMeasure("example.org", new AbortController().signal),
  ).rejects.toMatchObject({ code: "busy" });
  control.abort();
  await expect(job).rejects.toMatchObject({ code: "timeout" });
  await expect(
    localMeasure("127.0.0.1", new AbortController().signal),
  ).rejects.toMatchObject({ code: "blocked" });
});
