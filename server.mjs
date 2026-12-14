import { browserPath } from "./lib/browser-path.mjs";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { Accounts } from "./lib/accounts.mjs";
import { throttle } from "./lib/limits.mjs";
import { isIP } from "node:net";
import { classify } from "./lib/errors.mjs";
import { runJob } from "./lib/jobs.mjs";
import { DiagnosticError } from "./lib/network.mjs";

const publicUrl = process.env.RENDER_EXTERNAL_URL
  ? new URL(process.env.RENDER_EXTERNAL_URL)
  : null;

const types = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  woff2: "font/woff2",
  ttf: "font/ttf",
  json: "application/json",
  svg: "image/svg+xml",
};

const assets = new Set([
  "index.html",
  "style.css",
  "app.js",
  "pdf.js",
  "inter.woff2",
  "display.woff2",
  "display-ext.woff2",
  "extended.woff2",
  "inter.ttf",
  "logo.svg",
  "sample.json",
]);

function json(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

async function readInput(req) {
  const chunks = [];
  let bytes = 0;

  for await (const chunk of req.iterator({
    destroyOnReturn: false,
  })) {
    bytes += chunk.length;

    if (bytes > 4096) {
      req.resume();
      throw new DiagnosticError("large");
    }

    chunks.push(chunk);
  }

  const input = JSON.parse(
    Buffer.concat(chunks).toString("utf8"),
  );

  if (!input || Array.isArray(input) || typeof input !== "object")
    throw new DiagnosticError("invalid");

  return input;
}

const errors = {
  missing: 404,
  large: 413,
  timeout: 504,
  busy: 429,
  quota: 429,
  session: 401,
  credentials: 401,
  unavailable: 409,
  service: 503,
};

export function createServer({
  scan,
  lighthouse,
  limit = 20,
  database = ":memory:",
  requireLogin = false,
} = {}) {
  const accounts = new Accounts(database);
  const take = throttle();

  let active = 0,
    hashing = 0;

  const server = http.createServer(
    {
      requestTimeout: 12000,
      headersTimeout: 8000,
      connectionsCheckingInterval: 1000,
    },
    async (req, res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader(
        "Cross-Origin-Resource-Policy",
        "same-origin",
      );

      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      );

      const path = req.url.split("?")[0],
        host = req.headers.host,
        port = req.socket.localPort;

      let streaming = false;

      function event(data) {
        if (!res.destroyed && !res.writableEnded)
          res.write(JSON.stringify(data) + "\n");
      }

      function fail(status, error) {
        if (streaming) {
          event({ error });
          res.end();
        } else {
          json(res, status, { error });
        }
      }

      const expected = publicUrl
        ? publicUrl.origin
        : "http://" + host;

      const allowedHosts = publicUrl
        ? [publicUrl.host]
        : [
            "localhost:" + port,
            "127.0.0.1:" + port,
          ];

      if (!allowedHosts.includes(host))
        return fail(403, "origin");

      const name =
        path === "/" ? "index.html" : path.slice(1);

      if (req.method === "GET" && assets.has(name)) {
        try {
          const data = await readFile(
            new URL("./dist/" + name, import.meta.url),
          );

          res.writeHead(200, {
            "Content-Type": types[name.split(".").pop()],
            "Cache-Control": "no-cache",
          });

          res.end(data);
        } catch {
          fail(500, "build");
        }

        return;
      }

      const auth = path.match(
        /^\/api\/auth\/(register|login|logout|password|delete)$/,
      )?.[1];

      const job = [
        "/api/local",
        "/api/lighthouse",
        "/api/analyze",
      ].includes(path);

      if (!path.startsWith("/api/"))
        return fail(404, "missing");

      if (
        (req.headers.origin !== undefined &&
          req.headers.origin !== expected) ||
        ["cross-site", "same-site"].includes(
          req.headers["sec-fetch-site"],
        )
      )
        return fail(403, "origin");

      if (
        publicUrl &&
        ["/api/local", "/api/lighthouse"].includes(path)
      )
        return fail(409, "unavailable");

      const ip = req.socket.remoteAddress;

      if (!isIP(ip))
        return fail(403, "origin");

      const abort = new AbortController();

      res.on("close", () => abort.abort());

      let acquired = false,
        hashSlot = false;

      try {
        take("client:" + ip, 150);

        const s = accounts.session(req.headers.cookie);

        if (
          req.method === "GET" &&
          path === "/api/session"
        )
          return json(res, 200, {
            name: s?.name ?? null,
            tag: s?.tag ?? null,
            expires: s?.expiry ?? null,
            required: requireLogin,
            browserAvailable:
              !publicUrl && Boolean(browserPath()),
          });

        if (
          (s || req.headers["x-webscope-session"]) &&
          req.headers["x-webscope-session"] !==
            (s?.tag ?? "guest")
        )
          return fail(401, "session");

        if (
          req.method === "GET" &&
          path === "/api/history"
        ) {
          take("read:" + ip, 40);
          return json(res, 200, accounts.list(s));
        }

        if (
          req.method !== "POST" ||
          (!auth &&
            !job &&
            ![
              "/api/history/delete",
              "/api/history/lab",
            ].includes(path))
        )
          return fail(404, "missing");

        if (
          (s || auth || requireLogin) &&
          req.headers.origin !== expected
        )
          return fail(403, "origin");

        if (
          !/^application\/json(?:\s*;|$)/i.test(
            req.headers["content-type"] || "",
          )
        )
          return fail(415, "invalid");

        if (
          Number(req.headers["content-length"]) > 4096
        )
          return fail(413, "large");

        if (
          !auth &&
          (requireLogin || !job) &&
          !s
        )
          return fail(401, "session");

        const input = await readInput(req);

        if (auth) {
          if (auth !== "logout") {
            take("auth:" + ip, 12);
            take("auth:global", 60);

            if (auth === "register")
              take(
                "registration:" + ip,
                5,
                3600000,
              );

            if (
              auth === "login" &&
              typeof input.name === "string"
            )
              take(
                "login:" +
                  input.name.slice(0, 32).toLowerCase(),
                10,
                300000,
              );

            if (hashing >= 2)
              throw new DiagnosticError("busy");

            hashing++;
            hashSlot = true;
          }

          await accounts.auth(auth, input, s, res);

          return json(res, 200, { ok: true });
        }

        if (path === "/api/history/delete") {
          accounts.remove(s, input.id);

          return json(res, 200, { ok: true });
        }

        if (path === "/api/history/lab")
          return json(
            res,
            200,
            accounts.attach(
              s,
              input.id,
              input.lab,
              true,
            ),
          );

        if (typeof input.url !== "string")
          throw new DiagnosticError("invalid");

        if (
          s &&
          path !== "/api/analyze" &&
          input.id !== undefined &&
          accounts.report(s, input.id).url !==
            input.url
        )
          throw new DiagnosticError("invalid");

        if (active >= 2)
          throw new DiagnosticError("busy");

        take("all", limit);

        if (s)
          take("account:" + s.owner, 12);

        if (requireLogin)
          take("scans:" + ip, 16);

        active++;
        acquired = true;

        streaming =
          req.headers.accept ===
          "application/x-ndjson";

        if (streaming)
          res.writeHead(200, {
            "Content-Type": "application/x-ndjson",
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
          });

        const stage = (stage, count) => {
          if (streaming)
            event({ stage, count });
        };

        const opts = {
          stage,
          depth: input.depth,
          limit: input.limit,
          device: input.device,
        };

        const kind = path.slice(5);

        const custom =
          kind === "analyze"
            ? scan
            : kind === "lighthouse"
              ? lighthouse
              : null;

        const result = custom
          ? await custom(
              input.url,
              abort.signal,
              opts,
            )
          : await runJob(
              kind,
              input.url,
              abort.signal,
              opts,
            );

        abort.signal.throwIfAborted();

        if (s)
          accounts.active(s);

        const output = !s
          ? result
          : kind === "analyze"
            ? accounts.save(s, result)
            : input.id
              ? accounts.attach(
                  s,
                  input.id,
                  result,
                )
              : result;

        if (streaming) {
          event({ result: output });
          res.end();
          return;
        }

        json(res, 200, output);
      } catch (e) {
        const code = classify(e);

        if (!res.destroyed)
          fail(errors[code] ?? 400, code);
      } finally {
        if (acquired) active--;
        if (hashSlot) hashing--;
      }
    },
  );

  server.on("close", () => accounts.close());
  server.maxConnections = 48;

  return server;
}

if (
  process.argv[1] &&
  import.meta.url ===
    pathToFileURL(process.argv[1]).href
) {
  const port = Number(process.env.PORT || 3000);

  const host = publicUrl
    ? "0.0.0.0"
    : "127.0.0.1";

  createServer({
    requireLogin:
      process.env.WS_REQUIRE_LOGIN === "1",
    database:
      process.env.WS_DB || "./data/webscope.db",
  }).listen(port, host, () => {
    console.log(
      `WebScope http://${host}:${port}`,
    );

    if (publicUrl) {
      console.log(
        `Public URL: ${publicUrl.origin}`,
      );
    }
  });
}
