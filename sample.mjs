import { writeFile } from "node:fs/promises";
import { analyze } from "./analyzer.mjs";
import { localMeasure } from "./lib/local.mjs";
const data = await analyze("https://example.com/");
if (data.status !== 200 || !data.html) throw Error("No usable sample received");
if (!process.argv.includes("--network-only")) {
  data.labs = {};
  for (const device of ["mobile", "desktop"]) {
    data.labs[device] = await localMeasure(
      data.url,
      new AbortController().signal,
      { device },
    );
  }
  data.lighthouse = data.labs.mobile;
}
await writeFile(
  new URL("./public/sample.json", import.meta.url),
  JSON.stringify(data, null, 2),
);
