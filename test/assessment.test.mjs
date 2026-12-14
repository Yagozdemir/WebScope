import { test } from "node:test";
import assert from "node:assert/strict";
import { format } from "../public/report.js";
import { readFileSync } from "node:fs";
const sample = JSON.parse(readFileSync("public/sample.json"));
test("uses unrounded fractions, ignores missing measurements and disallows partial overall scores", () => {
  const d = {
    ...sample,
    labs: {},
    lighthouse: null,
    links: { items: [{ state: "unknown" }] },
    status: 200,
    ttfb: 700,
    cert: { ...sample.cert, daysLeft: 20 },
  };
  const { analysis: a } = format(d, false);
  assert.equal(a.weight, 80);
  const ratio = (arr) => arr.filter((x) => x.pass).length / arr.length;
  assert.equal(
    a.score,
    Math.round((100 * (30 * ratio(d.seo) + 30 * ratio(d.security) + 20)) / 80),
  );
  for (const override of [{ limited: true }, { html: null }, { status: 503 }])
    assert.equal(format({ ...d, ...override }, true).analysis.score, null);
});
test("includes measured zero scores, device metrics, issue evidence, severity order and localized fixes", () => {
  const mobile = {
    device: "mobile",
    metrics: { LCP: 3100, CLS: 0, TBT: 400 },
    scores: { performance: 0 },
    date: sample.checkedAt,
  };
  const d = {
    ...sample,
    lighthouse: mobile,
    labs: {
      mobile,
      desktop: { ...mobile, device: "desktop", scores: { performance: 100 } },
    },
    cert: { ...sample.cert, daysLeft: 5 },
    links: { items: [{ url: sample.url, status: 404, state: "broken" }] },
  };
  for (const en of [true, false]) {
    const a = format(d, en).analysis;
    assert.equal(a.weight, 100);
    assert.equal(a.groups.at(-1).score, 50);
    assert.equal(a.issues[0].severity, en ? "Critical" : "Kritik");
    assert.ok(
      a.issues.every((x) => x.technical && x.impact && x.fix && x.evidence),
    );
    assert.equal(a.issues.filter((x) => x.id === "LCP").length, 2);
    assert.ok(a.issues.some((x) => x.id === "broken"));
    assert.ok(!a.issues.some((x) => x.id === "CLS"));
  }
});
