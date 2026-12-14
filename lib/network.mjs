import { Resolver } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { networkInterfaces } from "node:os";
import { isIPv4 } from "node:net";

export class DiagnosticError extends Error {
  constructor(code, options) {
    super(
      code === "blocked"
        ? "Özel, yerel veya ayrılmış IP adresleri taranamaz."
        : code,
      options,
    );
    this.code = code;
  }
}
// An adapter can have a globally routable address. Exclude it too.
let localAddresses = new Set(),
  refreshed = -Infinity;
function localInterface(ip) {
  const now = performance.now();
  if (now - refreshed > 5000) {
    localAddresses = new Set(
      Object.values(networkInterfaces())
        .flat()
        .filter((row) => row.family === "IPv4")
        .map((row) => row.address),
    );
    refreshed = now;
  }
  return localAddresses.has(ip);
}
export function publicIPv4(ip) {
  // Azure's virtual infrastructure endpoint also uses a public-looking address.
  if (!isIPv4(ip) || ip === "168.63.129.16" || localInterface(ip)) return false;
  const [a, b, c] = ip.split(".").map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 &&
      (b === 168 ||
        (b === 0 && (c === 0 || c === 2)) ||
        (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}
export function normalize(raw) {
  const invalid = new DiagnosticError("invalid");
  if (
    typeof raw !== "string" ||
    !raw.trim() ||
    raw.length > 2048 ||
    /[\x00-\x1f\\]/.test(raw)
  )
    throw invalid;
  const s = raw.trim();
  let u;
  try {
    u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : "https://" + s);
  } catch {
    throw invalid;
  }
  const host = u.hostname.replace(/\.$/, "");
  if (
    !["http:", "https:"].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.port ||
    !host.includes(".") ||
    host.length > 253 ||
    host
      .split(".")
      .some(
        (label) => !/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/i.test(label),
      )
  )
    throw invalid;
  if (
    /(^|\.)(localhost|local|internal|home|lan|test|invalid|onion|arpa)$/.test(
      host,
    ) ||
    (isIPv4(host) && !publicIPv4(host))
  )
    throw new DiagnosticError("blocked");
  u.hostname = host;
  u.hash = "";
  if (u.href.length > 2048) throw invalid;
  return u;
}
export function checkAddresses(records) {
  if (!records?.length) throw new DiagnosticError("dns");
  if (!records.every(publicIPv4)) throw new DiagnosticError("blocked");
  return [...new Set(records)];
}
async function withResolver(signal, fn) {
  signal.throwIfAborted();
  const resolver = new Resolver({ timeout: 1800, tries: 2 });
  const cancel = () => resolver.cancel();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    return await fn(resolver);
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
export async function resolveHost(url, signal) {
  const start = performance.now(),
    host = url.hostname;
  if (isIPv4(host))
    return { addresses: checkAddresses([host]), ms: 0, ttl: null };
  const records = await withResolver(signal, (r) =>
    r.resolve4(host + ".", { ttl: true }),
  );
  return {
    addresses: checkAddresses(records.map((x) => x.address)),
    ms: Math.round(performance.now() - start),
    ttl: Math.min(...records.map((x) => x.ttl)),
  };
}
export async function extraDNS(url, signal) {
  if (isIPv4(url.hostname)) return {};
  return withResolver(
    AbortSignal.any([signal, AbortSignal.timeout(3000)]),
    async (r) => {
      const results = await Promise.all(
        ["AAAA", "CNAME", "NS", "MX"].map(async (type) => {
          try {
            const list = await r.resolve(url.hostname + ".", type);
            return [
              type,
              list
                .slice(0, 12)
                .map((x) =>
                  type === "MX" ? x.priority + " " + x.exchange : x,
                ),
            ];
          } catch (e) {
            return [
              type,
              ["ENODATA", "ENOTFOUND"].includes(e.code) ? [] : null,
            ];
          }
        }),
      );
      return Object.fromEntries(results);
    },
  );
}
function certificate(socket) {
  if (!socket.encrypted) return null;
  const c = socket.getPeerCertificate();
  return {
    issuer: c.issuer?.O || c.issuer?.CN || null,
    subject: c.subject?.CN || null,
    validFrom: c.valid_from,
    validTo: c.valid_to,
    daysLeft: Math.floor((Date.parse(c.valid_to) - Date.now()) / 86400000),
    authorized: socket.authorized,
    protocol: socket.getProtocol(),
    cipher: socket.getCipher()?.name,
  };
}
const redirect = (res) =>
  [301, 302, 303, 307, 308].includes(res.status) && res.headers.location;
export function pinnedLookup(address) {
  checkAddresses([address]);
  return (_host, options, cb) =>
    options.all ? cb(null, [{ address, family: 4 }]) : cb(null, address, 4);
}
function request(
  url,
  address,
  { signal, probe = false, method = "GET", maxBytes = 1024 * 1024 },
) {
  return new Promise((resolve, reject) => {
    const start = performance.now(),
      elapsed = () => Math.round(performance.now() - start);
    const timings = { tcp: null, tls: null };
    const req = (url.protocol === "https:" ? https : http).request(
      url,
      {
        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(probe ? 3500 : maxBytes > 1048576 ? 65000 : 8000),
        ]),
        method,
        agent: false,
        family: 4,
        autoSelectFamily: false,
        lookup: pinnedLookup(address),
        rejectUnauthorized: true,
        maxHeaderSize: 32768,
        headers: {
          "User-Agent": "WebScope/0.5 (website diagnostics)",
          Accept: "*/*",
          "Accept-Encoding": "identity",
        },
      },
      (res) => {
        const base = {
          status: res.statusCode,
          headers: res.headers,
          ttfb: elapsed(),
          cert: certificate(res.socket),
          timings,
        };
        let bytes = 0;
        const chunks = [];
        function finish(limited) {
          timings.download = Math.max(0, elapsed() - base.ttfb);
          resolve({
            ...base,
            body: Buffer.concat(chunks).toString("utf8"),
            bytes,
            limited,
          });
        }
        res.on("error", reject);
        if (probe || redirect(base)) {
          finish(false);
          res.destroy();
          return;
        }
        res.on("data", (chunk) => {
          const room = maxBytes - bytes;
          bytes += Math.min(room, chunk.length);
          chunks.push(chunk.subarray(0, room));
          if (chunk.length > room) {
            finish(true);
            res.destroy();
          }
        });
        res.on("end", () => finish(false));
      },
    );
    req.on("socket", (socket) => {
      socket.once("connect", () => {
        timings.tcp = elapsed();
      });
      socket.once("secureConnect", () => {
        timings.tls = elapsed() - timings.tcp;
      });
    });
    req.on("error", reject);
    req.end();
  });
}
// Keep the original Host and SNI. Never let a redirect or retry use a second, implicit resolver.
export async function follow(
  raw,
  options = {},
  deps = { resolveHost, request },
) {
  const { signal = AbortSignal.timeout(20000), origin } = options;
  let url = normalize(raw);
  const redirects = [];
  while (true) {
    signal.throwIfAborted();
    if (origin && url.origin !== origin) throw new DiagnosticError("external");
    options.charge?.();
    options.stage?.("dns");
    const dns = await deps.resolveHost(url, signal);
    const [ip] = checkAddresses(dns.addresses);
    options.stage?.("http");
    const result = await deps.request(url, ip, { ...options, signal });
    if (!redirect(result)) return { url, dns, result, redirects };
    if (options.noRedirects || redirects.length >= 3)
      throw new DiagnosticError("redirects");
    const next = normalize(new URL(result.headers.location, url).href);
    redirects.push({ from: url.href, to: next.href, status: result.status });
    url = next;
  }
}
