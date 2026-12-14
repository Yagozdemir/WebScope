import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectHTML } from "../lib/inspect.mjs";
import { technology } from "../lib/technology.mjs";
import { checkLinks, limits } from "../lib/crawl.mjs";
import { once } from "node:events";
import { createServer } from "../server.mjs";
test("passive technology evidence separates declarations from estimates", () => {
  const html = inspectHTML(
    '<meta name="generator" content="WordPress 6"><script src="/wp-content/a.js"></script><link href="/_next/a.css">',
  );
  const data = technology({ server: "nginx/1", "cf-ray": "secret" }, html);
  assert.deepEqual(
    data.filter((x) => !x.estimated).map((x) => x.name),
    ["nginx", "WordPress"],
  );
  assert.deepEqual(
    data.filter((x) => x.estimated).map((x) => x.name),
    ["Cloudflare", "Next.js"],
  );
  assert.ok(!JSON.stringify(data).includes("secret"));
  assert.deepEqual(technology({}, null), []);
});
test("rejects out-of-range and noninteger budgets", () => {
  for (const v of [
    { depth: 0 },
    { depth: 4 },
    { limit: 25 },
    { limit: 1.2 },
    { depth: "2" },
    { limit: null },
  ])
    assert.throws(() => limits(v), { code: "settings" });
});
test("walks a bounded same-origin graph, removes cycles and excludes deeper pages", async () => {
  const origin = "https://example.com",
    root = origin + "/";
  const load = async (raw, options) => {
    options.charge();
    const url = new URL(raw);
    assert.equal(options.origin, origin);
    return {
      url,
      result: {
        status: url.pathname === "/b" ? 410 : 200,
        headers: { "content-type": "text/html" },
        body: '<a href="/b"><a href="/a"><a href="/"><a href="//other.org/">',
      },
    };
  };
  const links = await checkLinks(
    [root + "a"],
    origin,
    new AbortController().signal,
    load,
    { root, depth: 2 },
  );
  assert.equal(links.requests, 3);
  assert.equal(links.broken, 1);
  assert.deepEqual(
    links.items.map((x) => x.level),
    [1, 2],
  );
  assert.equal(links.items[1].from, root + "a");
  const short = await checkLinks(
    [root + "a", root + "c"],
    origin,
    new AbortController().signal,
    load,
    { root, depth: 3, limit: 1 },
  );
  assert.equal(short.items.length, 1);
  assert.ok(short.partial);
});
test("streams real stage events without changing default JSON clients", async (t) => {
  const server = createServer({
    scan: async (url, signal, { stage, depth }) => {
      stage("dns");
      stage("links", 2);
      return { url, depth };
    },
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const res = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/analyze",
    {
      method: "POST",
      headers: {
        accept: "application/x-ndjson",
        "content-type": "application/json",
      },
      body: JSON.stringify({ url: "example.com", depth: 2 }),
    },
  );
  assert.deepEqual((await res.text()).trim().split("\n").map(JSON.parse), [
    { stage: "dns" },
    { stage: "links", count: 2 },
    { result: { url: "example.com", depth: 2 } },
  ]);
});
