import test from "node:test";
import assert from "node:assert/strict";
import { inspectHTML, checks } from "../lib/inspect.mjs";
import { technology } from "../lib/technology.mjs";
import { browserPath } from "../lib/browser-path.mjs";
import { assess } from "../public/assessment.js";

const url = "https://example.com/";
test("additional source diagnostics have evidence and bilingual fixes, without extra score penalties", () => {
  const html =
    inspectHTML(`<title>Site</title><title>Site</title><link rel="canonical" href="/"><link rel="canonical" href="/">
   <meta name="Description"><meta name="description"><script src="/_astro/main.js"></script>
   <img src="http://example.com/image"><img width="20" height="15" src="/ok"><form action="http://example.com/"></form>`);
  assert.equal(html.diagnostics.unsized, 1);
  assert.equal(html.diagnostics.httpAssets, 1);
  assert.ok(
    technology({}, html).some((x) => x.name === "Astro" && x.estimated),
  );
  const d = {
    url,
    html,
    status: 200,
    links: { items: [{ status: 503, url: url + "foo", state: "unknown" }] },
    redirects: [{ status: 301 }, { status: 302 }],
    ttfb: 32,
  };
  const run = (en, extra = {}) => assess({ ...d, ...extra }, [], [], en);
  const tr = run(false),
    en = run(true);
  assert.equal(run(false, { html: {} }).score, tr.score);
  for (const id of [
    "duplicate-titles",
    "duplicate-descriptions",
    "duplicate-canonicals",
    "form-transport",
    "dimensions",
    "mixed-content",
    "redirect-chain",
    "link-server",
  ]) {
    const a = tr.issues.find((i) => i.id === id),
      b = en.issues.find((i) => i.id === id);
    assert.ok(a.evidence && b.evidence, id);
    for (const field of ["name", "fix", "technical", "impact"])
      assert.notEqual(a[field], b[field]);
  }
  assert.ok(
    !run(false, { limited: true }).issues.some((i) => i.id === "dimensions"),
  );
});
test("a wildcard CSP frame policy takes precedence over X-Frame-Options", () => {
  const frame = (s) =>
    checks(
      new URL(url),
      { "content-security-policy": s, "x-frame-options": "DENY" },
      null,
    ).security.find((x) => x.id === "frame").pass;
  assert.equal(frame("frame-ancestors *"), false);
  assert.equal(frame("default-src 'self'; frame-ancestors 'none'"), true);
  assert.equal(frame("script-src 'self'"), true);
});
test("an unavailable optional browser path never starts a browser download", () => {
  const previous = process.env.CHROME_PATH;
  try {
    process.env.CHROME_PATH = "missing-browser-" + process.pid;
    assert.equal(browserPath(), null);
  } finally {
    if (previous === undefined) delete process.env.CHROME_PATH;
    else process.env.CHROME_PATH = previous;
  }
});
