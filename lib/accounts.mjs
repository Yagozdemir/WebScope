import { DatabaseSync } from "node:sqlite";
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import { DiagnosticError } from "./network.mjs";

const derive = promisify(scrypt);
const lifetime = 7 * 86400;
const random = () => randomBytes(32).toString("base64url");
const digest = (token) => createHash("sha256").update(token).digest("hex");
const fail = (code) => {
  throw new DiagnosticError(code);
};
const hash = (password, salt) =>
  derive(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
function validate(password) {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128 ||
    !password.trim()
  )
    fail("password");
}
export function username(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{3,32}$/.test(value))
    fail("username");
  return value.toLowerCase();
}
function imported(summary) {
  if (
    !summary ||
    summary.source !== "JSON" ||
    !["mobile", "desktop", "—"].includes(summary.device) ||
    typeof summary.version !== "string" ||
    !/^\d[\w.+-]{0,31}$/.test(summary.version) ||
    typeof summary.date !== "string" ||
    !Number.isFinite(Date.parse(summary.date))
  )
    fail("report");
  function numericKeys(keys, values, max) {
    const out = {};
    for (const key of keys) {
      const n = values?.[key];
      if (n !== undefined) {
        if (!Number.isFinite(n) || n < 0 || n > max) fail("report");
        out[key] = n;
      }
    }
    return out;
  }
  const scores = numericKeys(
    ["performance", "accessibility", "best-practices", "seo"],
    summary.scores,
    100,
  );
  if (!Object.keys(scores).length) fail("report");
  return {
    source: "JSON",
    scores,
    device: summary.device,
    version: summary.version,
    date: new Date(summary.date).toISOString(),
    metrics: numericKeys(
      ["LCP", "CLS", "TBT", "Speed Index", "FCP"],
      summary.metrics,
      1e9,
    ),
  };
}

function serialize(record) {
  const data = JSON.stringify(record);
  if (Buffer.byteLength(data) > 256 * 1024) fail("large");
  return data;
}

export class Accounts {
  #db;
  #cookie;
  #secure;
  constructor(path = ":memory:", secure = false) {
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.#db = new DatabaseSync(path);
    this.#secure = secure;
    this.#cookie = secure ? "__Host-webscope" : "webscope";
    this.#db.exec(`PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=3000;
    PRAGMA journal_mode=WAL;
    PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tag TEXT NOT NULL, expiry INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS session_owner ON sessions(owner,expiry);
    CREATE TABLE IF NOT EXISTS reports (
      seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL,owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS owner_reports ON reports(owner,seq);`);
  }
  close() {
    this.#db.close();
  }
  #transaction(fn) {
    this.#db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.#db.exec("COMMIT");
      return result;
    } catch (e) {
      this.#db.exec("ROLLBACK");
      throw e;
    }
  }
  session(cookie = "") {
    const raw = cookie
      .split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith(this.#cookie + "="))
      ?.split("=")[1];
    if (!raw || raw.length !== 43) return null;
    return (
      this.#db
        .prepare(
          "SELECT owner,name,tag,expiry,hash FROM sessions JOIN users ON users.id=owner WHERE hash=? AND expiry>?",
        )
        .get(digest(raw), Date.now()) ?? null
    );
  }
  active(s) {
    if (
      !s ||
      !this.#db
        .prepare("SELECT 1 FROM sessions WHERE hash=? AND owner=? AND expiry>?")
        .get(s.hash, s.owner, Date.now())
    )
      fail("session");
  }
  #setCookie(res, value) {
    res.setHeader(
      "Set-Cookie",
      this.#cookie +
        "=" +
        value +
        "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
        (value ? lifetime : 0) +
        (this.#secure ? "; Secure" : ""),
    );
  }
  #issue(owner, res) {
    const token = random(),
      expiry = Date.now() + lifetime * 1000;
    this.#db.prepare("DELETE FROM sessions WHERE expiry<=?").run(Date.now());
    this.#db
      .prepare(
        "DELETE FROM sessions WHERE hash IN (SELECT hash FROM sessions WHERE owner=? ORDER BY expiry DESC LIMIT -1 OFFSET 4)",
      )
      .run(owner);
    this.#db
      .prepare("INSERT INTO sessions(hash,owner,tag,expiry) VALUES(?,?,?,?)")
      .run(digest(token), owner, random(), expiry);
    this.#setCookie(res, token);
  }
  async auth(action, input, s, res) {
    if (action === "logout") {
      if (s) this.#db.prepare("DELETE FROM sessions WHERE hash=?").run(s.hash);
      this.#setCookie(res, "");
      return;
    }
    const create = action === "register",
      login = action === "login";
    if (!create && !login) this.active(s);
    const name = username(create || login ? input.name : s.name);
    const { password } = input;
    validate(password);
    const user = this.#db.prepare("SELECT * FROM users WHERE name=?").get(name);
    const salt = create ? random() : (user?.salt ?? random());
    const key = await hash(password, salt);
    if (create) {
      const id = randomUUID();
      return this.#transaction(() => {
        if (
          !this.#db
            .prepare("INSERT OR IGNORE INTO users VALUES(?,?,?,?)")
            .run(id, name, salt, key).changes
        )
          fail("unavailable");
        this.#issue(id, res);
      });
    }
    if (!user || !timingSafeEqual(user.verifier, key)) fail("credentials");
    if (login) {
      if (
        !this.#db
          .prepare("SELECT 1 FROM users WHERE id=? AND salt=?")
          .get(user.id, user.salt)
      )
        fail("credentials");
      return this.#issue(user.id, res);
    }
    if (action === "delete") {
      this.active(s);
      this.#db.prepare("DELETE FROM users WHERE id=?").run(s.owner);
      this.#setCookie(res, "");
      return;
    }
    if (action !== "password") fail("invalid");
    validate(input.next);
    const newSalt = random(),
      next = await hash(input.next, newSalt);
    this.active(s);
    this.#transaction(() => {
      this.#db
        .prepare("UPDATE users SET salt=?,verifier=? WHERE id=?")
        .run(newSalt, next, s.owner);
      this.#db.prepare("DELETE FROM sessions WHERE owner=?").run(s.owner);
      this.#issue(s.owner, res);
    });
  }
  list(s) {
    this.active(s);
    return this.#db
      .prepare(
        "SELECT data FROM reports WHERE owner=? ORDER BY seq DESC LIMIT 20",
      )
      .all(s.owner)
      .map((row) => JSON.parse(row.data));
  }
  save(s, report) {
    this.active(s);
    const id = randomUUID();
    const record = { ...report, id },
      data = serialize(record);
    this.#transaction(() => {
      this.#db
        .prepare("INSERT INTO reports(id,owner,data) VALUES(?,?,?)")
        .run(id, s.owner, data);
      this.#db
        .prepare(
          "DELETE FROM reports WHERE owner=? AND seq NOT IN (SELECT seq FROM reports WHERE owner=? ORDER BY seq DESC LIMIT 20)",
        )
        .run(s.owner, s.owner);
    });
    return record;
  }
  remove(s, id) {
    this.active(s);
    if (
      typeof id !== "string" ||
      !this.#db
        .prepare("DELETE FROM reports WHERE owner=? AND id=?")
        .run(s.owner, id).changes
    )
      fail("missing");
  }
  report(s, id) {
    this.active(s);
    const row =
      typeof id === "string" &&
      this.#db
        .prepare("SELECT data FROM reports WHERE owner=? AND id=?")
        .get(s.owner, id);
    if (!row) fail("missing");
    return JSON.parse(row.data);
  }
  attach(s, id, lab, fromFile = false) {
    const record = this.report(s, id);
    const summary = fromFile ? imported(lab) : lab;
    if (!["mobile", "desktop", "—"].includes(summary?.device)) fail("report");
    record.labs = { ...record.labs, [summary.device]: summary };
    record.lighthouse = summary;
    this.#db
      .prepare("UPDATE reports SET data=? WHERE owner=? AND id=?")
      .run(serialize(record), s.owner, id);
    return summary;
  }
}
