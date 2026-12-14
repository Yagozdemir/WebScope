import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import { createServer } from "../server.mjs";
async function setup(t, options) {
  const server = createServer(options).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/analyze";
  const send = (body = '{"url":"example.com"}', headers = {}) =>
    fetch(url, {
      method: "POST",
      body,
      headers: { "content-type": "application/json", ...headers },
    });
  return { url, send };
}
test("requires local Host, matching Origin and JSON within the byte budget", async (t) => {
  const { url, send } = await setup(t);
  const bad = await new Promise((resolve) =>
    http.get(url, { headers: { Host: "untrusted.test" } }, resolve),
  );
  assert.equal(bad.statusCode, 403);
  bad.resume();
  assert.equal(
    (await send(undefined, { origin: "https://other.test" })).status,
    403,
  );
  assert.equal(
    (await send(undefined, { "content-type": "text/plain" })).status,
    415,
  );
  assert.equal((await send("ç".repeat(2100))).status, 413);
  for (const body of ["null", "{}", "[", '{"url":"http://127.0.0.1/"}'])
    assert.equal((await send(body)).status, 400);
});
test("sanitizes errors, applies rate budget and sets CSP", async (t) => {
  const { send } = await setup(t, {
    scan: () => {
      throw Error("sensitive");
    },
    limit: 1,
  });
  const res = await send();
  assert.match(res.headers.get("content-security-policy"), /frame-ancestors/);
  assert.deepEqual(await res.json(), { error: "failed" });
  assert.equal((await send()).status, 429);
});
test("holds at most two slots, releases when done", async (t) => {
  const { promise, resolve } = Promise.withResolvers();
  const started = Promise.withResolvers();
  let n = 0;
  const { send } = await setup(t, {
    scan: () => {
      if (++n === 2) started.resolve();
      return promise;
    },
  });
  const pending = [send(), send()];
  await started.promise;
  try {
    assert.equal((await send()).status, 429);
  } finally {
    resolve({ status: 200 });
  }
  await Promise.all(pending);
  assert.equal((await send()).status, 200);
});
test("enforces byte cap on chunked streams and handles a split UTF-8 codepoint", async (t) => {
  const { url } = await setup(t, { scan: async (url) => ({ url }) });
  const send = (chunks) =>
    new Promise((resolve, reject) => {
      const req = http.request(
        url,
        { method: "POST", headers: { "content-type": "application/json" } },
        (res) => {
          let result = "";
          res.setEncoding("utf8");
          res.on("data", (x) => (result += x));
          res.on("end", () => resolve([res.statusCode, JSON.parse(result)]));
        },
      );
      req.on("error", reject);
      for (const chunk of chunks) req.write(chunk);
      req.end();
    });
  const input = { url: "https://example.com/ç" };
  const bytes = Buffer.from(JSON.stringify(input));
  assert.deepEqual(await send([bytes.subarray(0, -3), bytes.subarray(-3)]), [
    200,
    input,
  ]);
  assert.deepEqual(await send(["a".repeat(3000), "a".repeat(1500)]), [
    413,
    { error: "large" },
  ]);
});
