import { follow, DiagnosticError } from "./network.mjs";
import { inspectHTML, candidates } from "./inspect.mjs";
export function limits({ depth = 1, limit = 8 } = {}) {
  if (
    !Number.isInteger(depth) ||
    depth < 1 ||
    depth > 3 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 24
  )
    throw new DiagnosticError("settings");
  return { depth, limit };
}
export function readHTML(result) {
  const h = result.headers;
  if (
    !/^((text\/html)|(application\/xhtml\+xml))\b/i.test(
      h["content-type"] || "",
    ) ||
    (h["content-encoding"] && h["content-encoding"] !== "identity")
  )
    return null;
  try {
    return inspectHTML(result.body);
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}
// Breadth-first traversal. One shared budget covers redirects and GET fallbacks.
export async function checkLinks(
  urls,
  origin,
  parent,
  load = follow,
  options = {},
) {
  const { depth, limit } = limits(options);
  const { root, stage = () => {} } = options;
  const signal = AbortSignal.any([
    parent,
    AbortSignal.timeout(depth === 1 && limit <= 8 ? 7000 : 14000),
  ]);
  const items = [],
    seen = new Set([root]);
  const queue = [];
  let requests = 0,
    partial = false;
  function enqueue(list, level, from) {
    for (const url of list) {
      if (seen.has(url)) continue;
      if (seen.size >= 1001) {
        partial = true;
        break;
      }
      seen.add(url);
      if (queue.length < limit) queue.push({ url, level, from });
    }
  }
  function charge() {
    if (requests >= 48) throw new DiagnosticError("budget");
    requests++;
  }
  enqueue(urls, 1, root);
  async function visit(item) {
    const { url, level } = item;
    const expand = level < depth && queue.length < limit;
    const run = (method) =>
      load(url, {
        method,
        probe: !expand,
        signal,
        origin,
        charge,
        maxBytes: 256 * 1024,
      });
    try {
      let reply = await run(expand ? "GET" : "HEAD");
      if (!expand && [405, 501, 404, 410].includes(reply.result.status))
        reply = await run("GET");
      const { result } = reply,
        { status } = result;
      const state =
        status >= 200 && status < 300
          ? "ok"
          : [404, 410].includes(status)
            ? "broken"
            : "unknown";
      if (expand && state === "ok") {
        if (result.limited) partial = true;
        const html = readHTML(result);
        if (html)
          enqueue(candidates(html, reply.url), level + 1, reply.url.href);
      }
      return { ...item, status, state };
    } catch {
      return { ...item, status: null, state: "unknown" };
    }
  }
  while (items.length < queue.length && !signal.aborted && requests < 48) {
    const batch = queue.slice(items.length, items.length + 2);
    items.push(...(await Promise.all(batch.map(visit))));
    stage("links", items.length);
  }
  const found = seen.size - 1;
  return {
    depth,
    limit,
    requests,
    partial: partial || items.length < found || signal.aborted,
    found,
    items,
    broken: items.filter((x) => x.state === "broken").length,
    unknown: items.filter((x) => x.state === "unknown").length,
  };
}
