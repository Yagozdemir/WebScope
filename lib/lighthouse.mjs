import { DiagnosticError, normalize, resolveHost, follow } from "./network.mjs";
import { summarize } from "../public/lighthouse.js";
export async function measure(raw, parent = new AbortController().signal) {
  const signal = AbortSignal.any([parent, AbortSignal.timeout(70000)]);
  const target = normalize(raw);
  await resolveHost(target, signal);
  const endpoint = new URL(
    "https://www.googleapis.com/pagespeedonline/v5/runPagespeed",
  );
  endpoint.searchParams.set("url", target.href);
  endpoint.searchParams.set("strategy", "mobile");
  for (const c of ["performance", "accessibility", "best-practices", "seo"])
    endpoint.searchParams.append("category", c);
  if (process.env.PAGESPEED_API_KEY)
    endpoint.searchParams.set("key", process.env.PAGESPEED_API_KEY);
  const { result } = await follow(endpoint.href, {
    signal,
    origin: endpoint.origin,
    noRedirects: true,
    maxBytes: 16 * 1024 * 1024,
  });
  if (result.status === 429) throw new DiagnosticError("quota");
  if (result.status !== 200 || result.limited) throw new DiagnosticError("psi");
  try {
    return summarize(
      JSON.parse(result.body),
      target.href,
      "PageSpeed Insights",
    );
  } catch {
    throw new DiagnosticError("psi");
  }
}
