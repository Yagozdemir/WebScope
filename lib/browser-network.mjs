import http from "node:http";
import net from "node:net";
import { once } from "node:events";
import {
  normalize,
  resolveHost,
  checkAddresses,
  DiagnosticError,
  pinnedLookup,
} from "./network.mjs";

// Parse proxy targets strictly. In particular CONNECT authorities are not URLs.
export function destination(raw, tunnel) {
  if (
    typeof raw !== "string" ||
    (tunnel ? !/^[a-z0-9.-]+:443$/i.test(raw) : !/^http:\/\//i.test(raw))
  )
    throw new DiagnosticError("blocked");
  const url = normalize(tunnel ? "https://" + raw : raw);
  if (url.protocol !== (tunnel ? "https:" : "http:"))
    throw new DiagnosticError("blocked");
  return url;
}
export async function openGateway(control, lookup = resolveHost) {
  const server = http.createServer({
    maxHeaderSize: 32768,
    headersTimeout: 5000,
    requestTimeout: 8000,
  });
  const { signal } = control;
  const sockets = new Set();
  let attempts = 0,
    transferred = 0;
  const stop = () => control.abort(new DiagnosticError("budget"));
  function charge(buf) {
    transferred += buf.length;
    if (transferred > 32 * 1024 * 1024) stop();
  }
  function track(socket) {
    sockets.add(socket);
    socket.setTimeout(12000, () => socket.destroy());
    socket.on("error", () => socket.destroy());
    socket.once("close", () => sockets.delete(socket));
  }
  async function authorize(raw, tunnel) {
    if (++attempts > 140) {
      stop();
      throw new DiagnosticError("budget");
    }
    signal.throwIfAborted();
    const url = destination(raw, tunnel);
    const dns = await lookup(url, signal);
    signal.throwIfAborted();
    const [ip] = checkAddresses(dns.addresses);
    return { url, ip };
  }
  server.maxConnections = 28;
  server.on("connection", track);
  server.on("upgrade", (_, socket) => socket.destroy());
  server.on("connect", async (req, client, head) => {
    try {
      const { ip } = await authorize(req.url, true);
      if (client.destroyed) return;
      // Only encrypted traffic to the validated IPv4 literal on 443. Chrome verifies TLS.
      const remote = net.connect({ host: ip, family: 4, port: 443, signal });
      track(remote);
      client.once("close", () => remote.destroy());
      remote.once("close", () => client.destroy());
      remote.once("connect", () => {
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        if (head.length) {
          charge(head);
          remote.write(head);
        }
        client.on("data", charge);
        remote.on("data", charge);
        client.pipe(remote);
        remote.pipe(client);
      });
    } catch {
      client.destroy();
    }
  });
  server.on("request", async (req, res) => {
    try {
      if (
        !["GET", "HEAD"].includes(req.method) ||
        req.headers["transfer-encoding"] ||
        Number(req.headers["content-length"])
      )
        throw new Error();
      const { url, ip } = await authorize(req.url, false);
      if (res.destroyed) return;
      const headers = {};
      for (const key of [
        "accept",
        "accept-language",
        "accept-encoding",
        "user-agent",
        "range",
      ])
        if (req.headers[key]) headers[key] = req.headers[key];
      const remote = http.request(
        url,
        {
          agent: false,
          method: req.method,
          headers,
          lookup: pinnedLookup(ip),
          family: 4,
          autoSelectFamily: false,
          signal,
        },
        (reply) => {
          res.writeHead(reply.statusCode, reply.headers);
          reply.on("data", charge);
          reply.on("error", () => res.destroy());
          reply.pipe(res);
        },
      );
      remote.on("socket", track);
      remote.on("error", () => res.destroy());
      res.once("close", () => remote.destroy());
      remote.end();
    } catch {
      res.writeHead(403);
      res.end();
    }
  });
  signal.throwIfAborted();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  function close() {
    server.close();
    for (const socket of sockets) socket.destroy();
    signal.removeEventListener("abort", close);
  }
  signal.addEventListener("abort", close, { once: true });
  if (signal.aborted) {
    close();
    signal.throwIfAborted();
  }
  return { port: server.address().port, close };
}
