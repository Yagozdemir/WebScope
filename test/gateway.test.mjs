import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { once } from "node:events";
import { destination, openGateway } from "../lib/browser-network.mjs";
import { localMeasure, launchOptions } from "../lib/local.mjs";
test("rejects unsupported proxy destinations and ambiguous tunnel authorities", () => {
  for (const name of [
    "localhost:443",
    "127.0.0.1:443",
    "example.com:80",
    "example.com/secret:443",
    "a@b.com:443",
    "[::1]:443",
    "2130706433:443",
  ])
    assert.throws(() => destination(name, true));
  for (const name of [
    "http://127.0.0.1",
    "https://example.com",
    "http://example.com:8080",
    "/x",
  ])
    assert.throws(() => destination(name, false));
  assert.equal(destination("example.com:443", true).hostname, "example.com");
  assert.equal(destination("http://example.org/path", false).pathname, "/path");
  const opts = launchOptions(10000);
  assert.ok(
    opts.pipe &&
      !opts.acceptInsecureCerts &&
      !opts.args.includes("--no-sandbox"),
  );
});
test("mixed answers rejected on both proxy paths, abort closes listener", async (t) => {
  const control = new AbortController();
  let hits = 0;
  const { port, close } = await openGateway(control, async () => {
    hits++;
    return { addresses: ["1.1.1.1", "10.0.0.1"] };
  });
  t.after(close);
  const status = await new Promise((resolve, reject) =>
    http
      .get({ host: "127.0.0.1", port, path: "http://example.com/" }, (r) => {
        r.resume();
        resolve(r.statusCode);
      })
      .on("error", reject),
  );
  assert.equal(status, 403);
  const socket = net.connect(port, "127.0.0.1");
  let reply = "";
  socket.on("data", (d) => (reply += d));
  socket.write(
    "CONNECT example.com:443 HTTP/1.1\r\nHost: example.com:443\r\n\r\n",
  );
  await once(socket, "close");
  assert.equal(reply, "");
  assert.equal(hits, 2);
  control.abort();
  await assert.rejects(once(net.connect(port, "127.0.0.1"), "connect"), {
    code: "ECONNREFUSED",
  });
});
test("invalid device, local target and aborted work never launch Chrome", async () => {
  const signal = new AbortController().signal;
  await assert.rejects(
    localMeasure("example.com", signal, { device: "custom" }),
    { code: "invalid" },
  );
  await assert.rejects(localMeasure("http://127.0.0.1", signal), {
    code: "blocked",
  });
  await assert.rejects(localMeasure("example.com", AbortSignal.abort()), {
    name: "AbortError",
  });
});
