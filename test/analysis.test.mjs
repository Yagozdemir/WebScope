import { test } from "node:test";
import assert from "node:assert/strict";
import { candidates, checks, inspectHTML } from "../lib/inspect.mjs";
import { checkLinks } from "../analyzer.mjs";
const url = new URL("https://example.com/");
test("parses entities and ignores comments and script contents", () => {
  const h = inspectHTML(
    '<title>A &amp; B</title><!--<h1>--><script>"<img>"</script><img alt=""><meta name=robots content=noindex>',
  );
  assert.equal(h.title, "A & B");
  assert.equal(h.h1, 0);
  assert.equal(h.images, 1);
  assert.equal(h.missingAlt, 0);
  assert.equal(
    checks(url, {}, h).seo.find((x) => x.id === "robots").pass,
    false,
  );
});
test("does not count disabled HSTS or invalid framing as protection", () => {
  const a = checks(
    url,
    { "strict-transport-security": "max-age=0", "x-frame-options": "invalid" },
    null,
  );
  assert.deepEqual(
    a.security.filter((x) => x.pass).map((x) => x.id),
    ["https"],
  );
  assert.deepEqual(a.seo, []);
});
test("limits unique same-origin candidates and respects base, nofollow and fragments", () => {
  const h = inspectHTML(
    '<base href="/docs/"><a href="a#1"><a href="a#2"><a href="#skip"><a href="http://127.0.0.1/"><a href="//other.org/x"><a rel=nofollow href="b">',
  );
  assert.deepEqual(candidates(h, url), ["https://example.com/docs/a"]);
});
test("caps fan-out, retries unsupported HEAD and distinguishes unavailable links", async () => {
  const calls = [];
  const data = await checkLinks(
    Array.from({ length: 12 }, (_, i) => String(i)),
    url.origin,
    new AbortController().signal,
    async (u, o) => {
      calls.push(o);
      return {
        result: {
          status:
            u === "0" ? 404 : u === "1" ? 403 : o.method === "HEAD" ? 405 : 200,
        },
      };
    },
  );
  assert.equal(data.items.length, 8);
  assert.equal(data.broken, 1);
  assert.equal(data.unknown, 1);
  assert.equal(calls.length, 15);
  assert.ok(calls.every((x) => x.origin === url.origin && x.probe));
});
