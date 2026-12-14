import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../public/lighthouse.js";
import { measure } from "../lib/lighthouse.mjs";
test("Lighthouse rejects missing, unrelated or errored reports", () => {
  const r = {
    categories: { seo: { score: 0 } },
    lighthouseVersion: "12",
    fetchTime: "2026-01-01",
    finalUrl: "https://example.com/",
  };
  assert.deepEqual(summarize(r, r.finalUrl).scores, { seo: 0 });
  assert.throws(() => summarize(r, "https://example.com/other"));
  assert.throws(() => summarize({ ...r, runtimeError: {} }, r.finalUrl));
  assert.throws(() => summarize({}, r.finalUrl));
});
test("validates target before contacting PSI", async () =>
  await assert.rejects(measure("http://localhost.local/"), {
    code: "blocked",
  }));
