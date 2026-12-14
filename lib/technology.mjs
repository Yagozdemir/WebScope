// Only observations from the requested page. No version probing or extra requests.
export function technology(headers, html) {
  const signals = new Map();
  function add(name, kind, evidence, estimated = true) {
    if (name && !signals.has(name))
      signals.set(name, { name, kind, evidence, estimated });
  }
  for (const [key, kind] of [
    ["server", "server"],
    ["x-powered-by", "runtime"],
  ]) {
    const name = headers[key]?.match(/^[a-z0-9._-]+/i)?.[0].slice(0, 48);
    if (name) add(name, kind, key + " · " + name, false);
  }
  if (headers["cf-ray"]) add("Cloudflare", "edge", "cf-ray");
  if (headers["x-vercel-id"]) add("Vercel", "edge", "x-vercel-id");
  if (headers["x-amz-cf-id"]) add("CloudFront", "edge", "x-amz-cf-id");
  if (headers["x-nf-request-id"]) add("Netlify", "edge", "x-nf-request-id");
  if (headers["x-github-request-id"] && /github/i.test(headers.server || ""))
    add("GitHub", "edge", "server + x-github-request-id");
  if (headers["x-shopid"]) add("Shopify", "cms", "x-shopid");
  if (headers["x-drupal-cache"]) add("Drupal", "cms", "x-drupal-cache");
  if (headers["x-astro-cache"]) add("Astro", "framework", "x-astro-cache");
  if (html?.generator)
    add(html.generator, "generator", "meta[name=generator]", false);
  for (const [marker, name, kind] of [
    ["/wp-content/", "WordPress", "cms"],
    ["/_next/", "Next.js", "framework"],
    ["/_nuxt/", "Nuxt", "framework"],
    ["cdn.shopify.com/", "Shopify", "cms"],
    ["/sites/default/files/", "Drupal", "cms"],
    ["/_astro/", "Astro", "framework"],
    ["/_app/immutable/", "SvelteKit", "framework"],
    ["cdn.jsdelivr.net/", "jsDelivr", "edge"],
    ["static.wixstatic.com/", "Wix", "cms"],
    ["assets.squarespace.com/", "Squarespace", "cms"],
    ["/jquery", "jQuery", "library"],
    ["/bootstrap", "Bootstrap", "library"],
  ]) {
    if (html?.resources?.some((url) => url.toLowerCase().includes(marker)))
      add(name, kind, marker);
  }
  return [...signals.values()];
}
