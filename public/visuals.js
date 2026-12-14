import { animated } from "./scene.js";

// Keep the accessible value final throughout the animation. HTTP status codes,
// unavailable measurements and capped sizes must never be interpolated.
export function counter(value, animate = true) {
  const span = document.createElement("span");
  const text = String(value);
  span.className = "value";
  span.textContent = text;
  if (!animate || !animated() || !/^\d+(\.\d+)?$/.test(text) || !Number(text))
    return span;
  const digits = text.split(".")[1]?.length || 0;
  const final = document.createElement("span");
  final.className = "sr-only";
  final.textContent = text;
  const visual = document.createElement("span");
  visual.setAttribute("aria-hidden", "true");
  visual.textContent = "0";
  span.replaceChildren(visual, final);
  const start = performance.now();
  function tick(now) {
    if (!span.isConnected) return;
    const progress = Math.max(0, Math.min(1, (now - start) / 680));
    if (progress === 1 || !animated()) {
      span.textContent = text;
      return;
    }
    visual.textContent = (Number(text) * (1 - (1 - progress) ** 3)).toFixed(
      digits,
    );
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return span;
}

// Decorative, unitless line drawings. These are category symbols, never charts.
export function emblem(index, ok) {
  const make = (tag, attrs) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, v] of Object.entries(attrs)) node.setAttribute(key, v);
    return node;
  };
  const svg = make("svg", {
    viewBox: "0 0 100 86",
    class: "emblem",
    fill: "none",
    stroke: "currentColor",
    "stroke-linejoin": "round",
    "stroke-linecap": "round",
    "aria-hidden": "true",
  });
  const line = (d, opacity = 1, width = 1.3, fill = 0) =>
    svg.append(
      make("path", {
        d,
        opacity,
        fill: "currentColor",
        "fill-opacity": fill,
        "stroke-width": width,
      }),
    );
  const dot = (cx, cy, r = 2) =>
    svg.append(make("circle", { cx, cy, r, fill: "currentColor" }));
  const diamond = (x, y, dx, dy) =>
    `M${x - dx} ${y}l${dx} ${-dy} ${dx} ${dy} ${-dx} ${dy}Z`;
  if (index === 0) {
    line("M50 6L80 17V38Q80 62 50 79Q20 62 20 38V17Z", 0.32, 1);
    line("M50 12L74 21V39Q74 59 50 73Q26 59 26 39V21Z", 1, 1.6, 0.11);
    line("M50 16L70 24V39Q70 56 50 68Q30 56 30 39V24Z", 0.58, 1, 0.08);
    line("M50 16V68Q30 56 30 39V24Z", 0.31, 0.65, 0.35);
    line(ok ? "M39 40l8 8 15-17" : "M50 30V43M50 51v1", 1, 3.3);
    line("M7 29h12M0 36h16M10 43h9M80 50h12M84 43h15", 0.5);
  } else if (index === 1) {
    for (let i = 0; i <= 30; i++) {
      const a = (0.8 + (1.4 * i) / 30) * Math.PI;
      const point = (r) => `${50 + r * Math.cos(a)} ${47 + r * Math.sin(a)}`;
      line(
        "M" + point(35) + "L" + point(i % 5 ? 31 : 27),
        i % 5 ? 0.6 : 1,
        i % 5 ? 1.3 : 2,
      );
    }
    line("M18 70a39 39 0 1 1 64 0", 0.48);
    line("M29 62a26 26 0 1 1 42 0", 0.7, 2, 0.09);
    line("M48 44L69 28 52 50Z", 1, 1, 1);
    dot(50, 47, 4.5);
    line("M42 64h16", 0.75, 2);
  } else if (index === 2) {
    line("M50 20L17 38v15l33 19 33-19V38Z M17 38l33 19 33-19M50 57v15", 0.4);
    line("M50 26v14L22 55M50 40l28 15M22 55l28 16 28-16", 0.92, 1.5);
    for (const [x, y] of [
      [50, 16],
      [22, 54],
      [78, 54],
    ]) {
      line(diamond(x, y, 13, 7), 1, 1.4, 0.24);
      line(`M${x - 13} ${y}v11l13 7 13-7v-11M${x} ${y + 7}v11`, 1, 1.4, 0.15);
      dot(x, y, 2.4);
    }
    dot(50, 40, 3);
  } else {
    for (let i = 2; i >= 0; i--) {
      const y = 25 + i * 15;
      line(`M16 ${y}v5l34 17 34-17v-5M50 ${y + 17}v5`, 0.8, 1.3, 0.22);
      line(diamond(50, y, 34, 17), 1, 1.6, 0.13);
    }
    line(diamond(50, 25, 23, 11), 0.8, 1, 0.13);
    line("M27 25l23 11 23-11M50 14v22", 0.7);
    dot(50, 25, 2);
  }
  return svg;
}
