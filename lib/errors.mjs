import { DiagnosticError } from "./network.mjs";
export function classify(err) {
  if (err instanceof DiagnosticError) return err.code;
  if (
    ["ABORT_ERR", "ETIMEOUT", "ECANCELLED", "ETIMEDOUT"].includes(err.code) ||
    err.name === "TimeoutError"
  )
    return "timeout";
  if (/CERT|TLS|SSL|VERIFY/.test(err.code)) return "tls";
  if (["ENOTFOUND", "ENODATA", "ESERVFAIL", "EREFUSED"].includes(err.code))
    return "dns";
  if (err instanceof SyntaxError || err.code === "ERR_INVALID_URL")
    return "invalid";
  return "failed";
}
