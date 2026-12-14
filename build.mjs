import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";
import { globe } from "./lib/globe.mjs";
await mkdir("dist", { recursive: true });
await build({
  entryPoints: ["public/app.js", "public/pdf.js"],
  bundle: true,
  define: { WEB_SCOPE_LAND: JSON.stringify(globe()) },
  minify: true,
  format: "esm",
  outdir: "dist",
  external: ["/pdf.js"],
  target: "es2022",
});
for (const file of ["index.html", "style.css", "logo.svg", "sample.json"])
  await copyFile("public/" + file, "dist/" + file);
for (const [file, kind] of [
  ["inter", "latin"],
  ["extended", "latin-ext"],
])
  await copyFile(
    "node_modules/@fontsource-variable/inter/files/inter-" +
      kind +
      "-wght-normal.woff2",
    "dist/" + file + ".woff2",
  );
await copyFile(
  "node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf",
  "dist/inter.ttf",
);
for (const suffix of ["", "-ext"]) {
  await copyFile(
    "node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin" +
      suffix +
      "-wght-normal.woff2",
    "dist/display" + suffix + ".woff2",
  );
}
