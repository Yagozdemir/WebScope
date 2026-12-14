import { DiagnosticError } from "./network.mjs";
// Per-process, bounded rolling windows. Never trust client-supplied forwarding headers.
export function throttle() {
  const groups = new Map();
  return (key, max, window = 60000) => {
    const now = Date.now();
    if (groups.size >= 5000) {
      for (const [id, list] of groups)
        if (list.at(-1) <= now) groups.delete(id);
      if (groups.size >= 5000 && !groups.has(key))
        throw new DiagnosticError("busy");
    }
    const list = (groups.get(key) ?? []).filter((x) => x > now);
    if (list.length >= max) throw new DiagnosticError("busy");
    list.push(now + window);
    groups.set(key, list);
  };
}
