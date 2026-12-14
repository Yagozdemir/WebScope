import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, publicIPv4, inspectHTML, analyze } from "../analyzer.mjs";
test("normalizes web URLs", () =>
  assert.equal(normalize("example.com").href, "https://example.com/"));
test("rejects credentials, nonstandard ports, local names and non-HTTP schemes", () => {
  for (const u of [
    "http://a:b@example.com",
    "http://example.com:8080",
    "http://localhost",
    "file:///etc/passwd",
  ])
    assert.throws(() => normalize(u));
});
test("blocks private and reserved IPv4", () => {
  for (const ip of [
    "127.0.0.1",
    "10.0.0.1",
    "169.254.169.254",
    "192.168.0.1",
    "172.16.0.1",
    "100.64.0.1",
    "198.18.0.1",
    "203.0.113.1",
    "::1",
    "224.0.0.1",
  ])
    assert.equal(publicIPv4(ip), false);
  assert.equal(publicIPv4("8.8.8.8"), true);
});
test("extracts HTML audit fields", () => {
  const result = inspectHTML(
    '<html lang="tr"><head><title>Demo</title><meta content="Description" name="description"><meta name="viewport" content="width=device-width"><link href="https://example.com" rel="canonical"></head><h1>Hello</h1><img src="a"><img alt="" src="b">',
  );
  assert.equal(result.title, "Demo");
  assert.equal(result.description, "Description");
  assert.equal(result.lang, "tr");
  assert.equal(result.h1, 1);
  assert.equal(result.missingAlt, 1);
  assert.equal(result.canonical, "https://example.com");
});
test("rejects direct private-address requests before connection", async () => {
  await assert.rejects(analyze("http://127.0.0.1"), /Özel/);
});
