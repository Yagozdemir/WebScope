import { normalize, follow, extraDNS } from "./lib/network.mjs";
import { checks, candidates, inspectHTML } from "./lib/inspect.mjs";
export { normalize, publicIPv4 } from "./lib/network.mjs";
export { inspectHTML } from "./lib/inspect.mjs";

import { readHTML, limits, checkLinks } from "./lib/crawl.mjs";
import { technology } from "./lib/technology.mjs";
export { checkLinks };
export async function analyze(
  raw,
  parent = new AbortController().signal,
  options = {},
) {
  const { depth, limit } = limits(options),
    { stage = () => {} } = options;
  const started = performance.now(),
    initial = normalize(raw).href;
  const signal = AbortSignal.any([parent, AbortSignal.timeout(30000)]);
  const { url, dns, result, redirects } = await follow(initial, {
    signal,
    stage,
  });
  stage("inspect");
  const h = result.headers,
    contentType = h["content-type"] || "—";
  const html = readHTML(result);
  const technologies = technology(h, html);
  if (html) delete html.resources;
  const urls = html ? candidates(html, url) : [];
  if (html) {
    delete html.anchors;
    delete html.base;
  }
  stage("links", 0);
  const [records, links] = await Promise.all([
    extraDNS(url, signal),
    checkLinks(urls, url.origin, signal, follow, {
      depth,
      limit,
      root: url.href,
      stage,
    }),
  ]);
  signal.throwIfAborted();
  stage("report");
  return {
    url: url.href,
    initial,
    checkedAt: new Date().toISOString(),
    status: result.status,
    ttfb: result.ttfb,
    totalMs: Math.round(performance.now() - started),
    bytes: result.bytes,
    limited: result.limited,
    dns: { ...dns, records },
    cert: result.cert,
    redirects,
    contentType,
    timings: result.timings,
    cache: h["cache-control"]?.slice(0, 512),
    encoding: h["content-encoding"] || "identity",
    ...checks(url, h, html),
    html,
    technologies,
    links,
  };
}
