export function summarize(input, expected, source = "JSON") {
  const r = input?.lighthouseResult ?? input;
  const fail = () => {
    throw Error("report");
  };
  if (
    !r?.categories ||
    r.runtimeError ||
    typeof r.lighthouseVersion !== "string" ||
    !Number.isFinite(Date.parse(r.fetchTime))
  )
    fail();
  const actual = new URL(r.finalDisplayedUrl || r.finalUrl || r.requestedUrl);
  actual.hash = "";
  if (actual.href !== new URL(expected).href) fail();
  const scores = {};
  for (const key of ["performance", "accessibility", "best-practices", "seo"]) {
    const score = r.categories[key]?.score;
    if (Number.isFinite(score) && score >= 0 && score <= 1)
      scores[key] = Math.round(score * 100);
  }
  if (!Object.keys(scores).length) fail();
  const metrics = {};
  for (const [key, id] of Object.entries({
    FCP: "first-contentful-paint",
    "Speed Index": "speed-index",
    LCP: "largest-contentful-paint",
    TBT: "total-blocking-time",
    CLS: "cumulative-layout-shift",
  })) {
    const n = r.audits?.[id]?.numericValue;
    if (Number.isFinite(n) && n >= 0)
      metrics[key] = key === "CLS" ? +n.toFixed(3) : Math.round(n);
  }
  return {
    source,
    version: r.lighthouseVersion.slice(0, 32),
    device:
      r.configSettings?.formFactor === "desktop"
        ? "desktop"
        : r.configSettings?.formFactor === "mobile"
          ? "mobile"
          : "—",
    date: new Date(r.fetchTime).toISOString(),
    scores,
    metrics,
  };
}
