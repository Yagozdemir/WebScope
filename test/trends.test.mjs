import { test } from "node:test";
import assert from "node:assert/strict";
import { series } from "../public/trends.js";
test("trends stay URL and device specific, exclude missing measurements and sort by actual run time", () => {
  const page = "https://example.com/";
  const history = [
    {
      url: page,
      checkedAt: "2026-10-02",
      ttfb: 20,
      labs: {
        desktop: {
          device: "desktop",
          date: "2026-10-04",
          metrics: { CLS: 0.02 },
        },
      },
    },
    {
      url: page,
      checkedAt: "2026-10-01",
      ttfb: 0,
      lighthouse: { device: "mobile", date: "2026-10-03", metrics: { CLS: 0 } },
    },
    { url: page + "other", checkedAt: "2026-10-01", ttfb: 40 },
  ];
  assert.deepEqual(
    series(history, page, "TTFB").map((x) => x.value),
    [0, 20],
  );
  assert.deepEqual(
    series(history, page, "CLS", "mobile").map((x) => x.value),
    [0],
  );
  assert.deepEqual(
    series(history, page, "CLS", "desktop").map((x) => x.value),
    [0.02],
  );
  assert.equal(series(history, page, "LCP", "mobile").length, 0);
});
