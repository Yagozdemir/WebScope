import { geoEquirectangular, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import { readFileSync } from "node:fs";

// Scan-convert projected coastlines once at build time. The browser only
// needs a one-bit land mask, not a geographic library or full atlas.
export function globe() {
  const atlas = JSON.parse(
    readFileSync("node_modules/world-atlas/land-110m.json"),
  );
  const width = 512,
    height = width / 2;
  const project = geoEquirectangular()
    .translate([width / 2, height / 2])
    .scale(width / (2 * Math.PI));
  const mask = Buffer.alloc((width * height) / 8);
  const rows = Array.from({ length: height }, () => []);
  let first, last;
  const context = {
    moveTo(x, y) {
      first = last = [x, y];
    },
    lineTo(x, y) {
      const [u, v] = last;
      last = [x, y];
      for (
        let j = Math.max(0, Math.ceil(Math.min(y, v) - 0.5));
        j < height && j + 0.5 < Math.max(y, v);
        j++
      )
        rows[j].push(u + ((j + 0.5 - v) * (x - u)) / (y - v));
    },
    closePath() {
      this.lineTo(...first);
    },
  };
  geoPath(project, context)(feature(atlas, atlas.objects.land));
  rows.forEach((xs, y) => {
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i += 2) {
      for (
        let x = Math.max(0, Math.ceil(xs[i] - 0.5));
        x < width && x + 0.5 < xs[i + 1];
        x++
      ) {
        const idx = y * width + x;
        mask[idx >> 3] |= 1 << (idx & 7);
      }
    }
  });
  return mask.toString("base64");
}
