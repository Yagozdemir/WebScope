import { DiagnosticError } from "./network.mjs";
export async function runJob(kind, url, signal, options) {
  switch (kind) {
    case "analyze":
      return (await import("../analyzer.mjs")).analyze(url, signal, options);
    case "local":
      return (await import("./local.mjs")).localMeasure(url, signal, options);
    case "lighthouse":
      return (await import("./lighthouse.mjs")).measure(url, signal);
    default:
      throw new DiagnosticError("invalid");
  }
}
