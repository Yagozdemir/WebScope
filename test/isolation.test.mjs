import { test } from "node:test";
import assert from "node:assert/strict";
import { publicIPv4, checkAddresses, normalize } from "../lib/network.mjs";
import { destination } from "../lib/browser-network.mjs";

test("rejects mixed answers across reserved IPv4 boundaries", () => {
  for (const ip of [
    "0.0.0.0",
    "10.255.255.255",
    "100.127.255.255",
    "127.255.255.255",
    "168.63.129.16",
    "169.254.255.255",
    "172.31.255.255",
    "192.0.0.255",
    "192.0.2.255",
    "192.88.99.255",
    "192.168.255.255",
    "198.19.255.255",
    "198.51.100.255",
    "203.0.113.255",
    "224.0.0.0",
    "255.255.255.255",
  ]) {
    assert.equal(publicIPv4(ip), false, ip);
    assert.throws(() => checkAddresses(["1.1.1.1", ip]), { code: "blocked" });
  }
});
test("Internal aliases, metadata and private targets are rejected before DNS or HTTP", () => {
  for (const name of [
    "host.docker.internal",
    "gateway.docker.internal.",
    "169.254.169.254",
    "10.1.2.3",
    "172.31.255.254",
    "192.168.0.1",
    "100.100.100.200",
    "127.0.0.11",
    "0xc0a80001",
    "[::ffff:c0a8:1]",
    "[fd00::1]",
  ]) {
    assert.throws(() => normalize("https://" + name + "/"));
    assert.throws(() => destination(name + ":443", true));
    assert.throws(() => destination("http://" + name + "/", false));
  }
});
