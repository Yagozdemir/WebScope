import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalize,
  follow,
  pinnedLookup,
  checkAddresses,
} from "../lib/network.mjs";
test("rejects alternate IP forms, scoped names and invalid input", () => {
  for (const x of [
    "127.1",
    "168.63.129.16",
    "http://0x7f000001",
    "2130706433",
    "[::1]",
    "a.local.",
    "s.localhost",
    "https://s.internal/",
    "http://[::ffff:127.0.0.1]/",
    "user:pass@site.com",
    "https://example.com:81",
    "https://example.com\\@foo.com",
    null,
    [],
  ])
    assert.throws(() => normalize(x));
  assert.equal(
    normalize("HTTPS://EXAMPLE.COM.:443/x#y").href,
    "https://example.com/x",
  );
});
test("rejects the entire mixed DNS answer, pins a single validated address", () => {
  assert.throws(() => checkAddresses(["1.1.1.1", "10.0.0.1"]));
  assert.throws(() => pinnedLookup("169.254.169.254"));
  pinnedLookup("1.1.1.1")("example.com", { all: true }, (_, rows) =>
    assert.deepEqual(rows, [{ address: "1.1.1.1", family: 4 }]),
  );
});
test("revalidates after redirect before contacting the next destination", async () => {
  for (const location of [
    "http://127.0.0.1/",
    "/next",
    "https://example.org",
  ]) {
    let calls = 0,
      lookups = 0;
    const deps = {
      resolveHost: async () => ({
        addresses: [++lookups === 1 ? "1.1.1.1" : "192.168.1.1"],
      }),
      request: async () => {
        calls++;
        return { status: 302, headers: { location } };
      },
    };
    await assert.rejects(follow("example.com", {}, deps), { code: "blocked" });
    assert.equal(calls, 1);
  }
});
test("bounds redirects and honors aborts and link origin", async () => {
  let calls = 0;
  const deps = {
    resolveHost: async () => ({ addresses: ["1.1.1.1"] }),
    request: async () => {
      calls++;
      return { status: 301, headers: { location: "/again" } };
    },
  };
  await assert.rejects(follow("example.com", {}, deps), { code: "redirects" });
  await assert.rejects(
    follow("example.com", { signal: AbortSignal.abort() }, deps),
  );
  await assert.rejects(
    follow("example.com", { origin: "https://example.org" }, deps),
    { code: "external" },
  );
  assert.equal(calls, 4);
});
test("no redirects are followed for the remote measurement provider", async () => {
  let requests = 0;
  const deps = {
    resolveHost: async () => ({ addresses: ["1.1.1.1"] }),
    request: async () => {
      requests++;
      return { status: 302, headers: { location: "https://example.net/" } };
    },
  };
  await assert.rejects(follow("example.com", { noRedirects: true }, deps), {
    code: "redirects",
  });
  assert.equal(requests, 1);
});
