import { Accounts } from "../lib/accounts.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { createServer } from "../server.mjs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const secret = () => randomBytes(16).toString("hex");
const url = "https://example.com/";
async function serve(t, options = {}) {
  const server = createServer({
    scan: async (url) => ({ url }),
    ...options,
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    if (server.listening) server.close();
  });
  const base = "http://127.0.0.1:" + server.address().port;
  function client() {
    const state = { cookie: "", tag: "guest" };
    const send = async (path, body, headers = {}) => {
      const r = await fetch(base + "/api/" + path, {
        headers: {
          "Content-Type": "application/json",
          Origin: base,
          Cookie: state.cookie,
          "x-webscope-session": state.tag,
          ...headers,
        },
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
      });
      const cookie = r.headers.get("set-cookie");
      if (cookie) state.cookie = cookie.split(";")[0];
      const data = await r.json();
      if (path === "session") state.tag = data.tag || "guest";
      return { status: r.status, data, cookie };
    };
    return {
      state,
      send,
      auth: async (name, password, action = "register") => {
        const res = await send("auth/" + action, { name, password });
        assert.equal(res.status, 200);
        await send("session");
        return res;
      },
    };
  }
  return {
    client,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
test("owner boundaries include deletes, manual imports, live measurements and stale sessions", async (t) => {
  const { client } = await serve(t);
  const alice = client(),
    bob = client();
  const res = await alice.auth("alice", secret());
  assert.match(res.cookie, /HttpOnly; SameSite=Strict/);
  await bob.auth("bob", secret());
  const {
    data: { id },
  } = await alice.send("analyze", { url });
  assert.ok(id);
  assert.deepEqual((await bob.send("history")).data, []);
  for (const path of ["history/delete", "history/lab", "local", "lighthouse"])
    assert.equal((await bob.send(path, { url, id })).status, 404);
  assert.equal(
    (
      await alice.send(
        "history/delete",
        { id },
        { origin: "https://bad.example" },
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await alice.send(
        "history/delete",
        { id },
        { "x-webscope-session": bob.state.tag },
      )
    ).status,
    401,
  );
  const lab = {
    source: "JSON",
    version: "13.0.0",
    device: "mobile",
    metrics: { CLS: 0 },
    scores: { performance: 90 },
    date: new Date().toISOString(),
  };
  assert.equal((await alice.send("history/lab", { id, lab })).status, 200);
  assert.equal(
    (await alice.send("history")).data[0].lighthouse.scores.performance,
    90,
  );
  assert.equal((await alice.send("history/delete", { id })).status, 200);
  const old = { ...alice.state };
  await alice.send("auth/logout", {});
  Object.assign(alice.state, old);
  assert.equal((await alice.send("history")).status, 401);
});
test("reports persist across restart, password rotation revokes sessions and account deletion cascades", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "webscope-db-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const opts = { database: join(dir, "db") };
  const a = await serve(t, opts);
  const first = a.client(),
    password = secret(),
    next = secret();
  await first.auth("caseuser", password);
  await first.send("analyze", { url });
  await a.close();
  const b = await serve(t, opts);
  const second = b.client(),
    old = b.client();
  Object.assign(old.state, first.state);
  await second.auth("CaseUser", password, "login");
  assert.equal((await second.send("history")).data[0].url, url);
  assert.equal(
    (await second.send("auth/password", { password, next })).status,
    200,
  );
  assert.equal((await old.send("history")).status, 401);
  await second.send("session");
  assert.equal(
    (await second.send("auth/delete", { password: next })).status,
    200,
  );
  const fresh = b.client();
  await fresh.auth("caseuser", secret());
  assert.deepEqual((await fresh.send("history")).data, []);
  await b.close();
});
test("optional local login cannot be bypassed by forwarded IP headers", async (t) => {
  const { client } = await serve(t, { requireLogin: true });
  const a = client();
  assert.equal((await a.send("session")).data.required, true);
  assert.equal(
    (await a.send("analyze", { url }, { "X-WebScope-IP": "127.0.0.1" })).status,
    401,
  );
  await a.auth("local_user", secret());
  assert.equal((await a.send("analyze", { url })).status, 200);
});
test("invalid fields, generic rejection and authentication budget", async (t) => {
  const { client } = await serve(t);
  const c = client();
  assert.equal(
    (await c.send("auth/register", { name: "foo", password: "short" })).data
      .error,
    "password",
  );
  assert.equal(
    (await c.send("auth/login", { name: "nobody", password: secret() })).data
      .error,
    "credentials",
  );
  for (let i = 0; i < 10; i++) await c.send("auth/login", { name: "!" });
  assert.equal(
    (await c.send("auth/login", { name: "invalid", password: secret() }))
      .status,
    429,
  );
});
test("latest 20 reports are retained and deletion invalidates active sessions", async (t) => {
  const db = new Accounts();
  t.after(() => db.close());
  let cookie;
  const password = secret();
  await db.auth("register", { name: "retention", password }, null, {
    setHeader: (name, value) => (cookie = value.split(";")[0]),
  });
  const session = db.session(cookie);
  const first = db.save(session, { url });
  for (let i = 1; i <= 20; i++) db.save(session, { url: url + i });
  assert.equal(db.list(session).length, 20);
  assert.equal(db.list(session)[0].url, url + "20");
  assert.throws(() => db.report(session, first.id), { code: "missing" });
  assert.throws(() => db.save(session, { data: "x".repeat(262144) }), {
    code: "large",
  });
  const big = db.save(session, { url, data: "x".repeat(262000) });
  assert.throws(
    () =>
      db.attach(session, big.id, { device: "mobile", data: "x".repeat(256) }),
    { code: "large" },
  );
  assert.equal(db.report(session, big.id).labs, undefined);
  await db.auth("delete", { password }, session, { setHeader: () => {} });
  assert.throws(() => db.save(session, { url }), { code: "session" });
});
