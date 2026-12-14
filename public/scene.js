// Orthographic projection of a rotating sphere. Coordinates are expressed in
// globe radii except for screen-space halos, so the same scene scales to phones.
const mask = atob(WEB_SCOPE_LAND);
const geometry = new Map();
const { cos, sin, PI } = Math,
  tau = 2 * PI,
  degree = PI / 180;
const green = "#00e89d",
  gold = "#ffb547";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const small = matchMedia("(max-width: 760px)");
const fine = matchMedia("(pointer: fine)");
let paused = false;
try {
  paused = localStorage.getItem("ws-motion") === "off";
} catch {}
export const animated = () => !paused && !reduced.matches;
function points(step) {
  if (geometry.has(step)) return geometry.get(step);
  const positions = [];
  for (let y = 2; y < 256; y += step) {
    const lat = ((128 - y) * PI) / 256;
    const width = cos(lat);
    for (let x = 0; x < 512; x += step / width) {
      const i = (y | 0) * 512 + (x | 0);
      if (!(mask.charCodeAt(i >> 3) & (1 << (i & 7)))) continue;
      const lon = ((x - 256) * PI) / 256;
      positions.push(sin(lon) * width, -sin(lat), cos(lon) * width);
    }
  }
  const mesh = new Float32Array(positions);
  geometry.set(step, mesh);
  return mesh;
}
// Static Bézier paths form a luminous horizon behind the globe. Animate the
// whole layer with CSS so the individual curves never need to be recomputed.
function horizon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 1600 420");
  svg.setAttribute("preserveAspectRatio", "none");
  const lines = small.matches ? 14 : 36;
  for (let i = 0; i < lines; i++) {
    const p = document.createElementNS(ns, "path");
    const t = i / (lines - 1);
    p.setAttribute(
      "d",
      `M-50 ${212 + 200 * t} C 280 ${390 - 128 * t}, 390 ${355 + 128 * t}, 640 ${338 + 37 * t} S 970 ${150 + 280 * t}, 1200 ${249 + 19 * t} S 1550 ${158 - 170 * t}, 1700 ${242 + 175 * t}`,
    );
    p.setAttribute("stroke", i % 9 === 0 ? gold : green);
    p.setAttribute("stroke-width", i % 8 === 0 ? "1.3" : "0.65");
    if (i % 4 !== 0) p.setAttribute("stroke-dasharray", i % 2 ? "1 4" : "1 2");
    p.setAttribute("opacity", String(0.22 + 0.4 * t));
    svg.append(p);
  }
  document.querySelector("#waves").append(svg);
}
export function createScene(button, icons) {
  horizon();
  const canvas = document.querySelector("#earth"),
    hero = document.querySelector("#hero");
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return () => {};
  let visible = true,
    lite = false,
    w,
    h,
    r,
    cx,
    cy,
    dpr,
    land,
    frame,
    last = 0,
    time = 0,
    lang = false,
    scanning = false,
    light = false;
  const particles = Array.from({ length: 155 }, (_, i) => [
    Math.random(),
    Math.random(),
    Math.random(),
    i % 6 === 0 ? gold : green,
  ]);
  const label = () => {
    const action = paused
      ? lang
        ? "Resume animations"
        : "Animasyonları sürdür"
      : lang
        ? "Pause animations"
        : "Animasyonları duraklat";
    button.hidden = reduced.matches;
    button.setAttribute("aria-label", action);
    button.title = action;
    button.replaceChildren(icons(paused));
    document.documentElement.toggleAttribute("data-still", !animated());
  };
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) {
      cancelAnimationFrame(frame);
      return;
    }
    const phone = small.matches;
    lite = phone || w < 350;
    dpr = Math.min(devicePixelRatio, phone ? 1.25 : 1.75);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    r = Math.min(h * 0.394, w * (phone ? 0.285 : 0.224));
    cx = w * (phone ? 0.6 : 0.55);
    cy = h * 0.5;
    land = points(lite ? 2.65 : 1.34);
    restart();
  }
  function circle(x, y, radius, fill, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fill();
  }
  function halo(x, y, radius, color, opacity) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color + "00");
    circle(x, y, radius, g, opacity);
  }
  function node(x, y, tint, scale = 1) {
    halo(x, y, 15 * scale, tint, 0.46);
    halo(x, y, 6 * scale, tint, 0.9);
    circle(x, y, 2.75 * scale, tint);
    circle(x, y, 1.55 * scale, "#fffbe6");
  }
  function stroke(path, color, alpha, width = 1) {
    ctx.beginPath();
    path();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }
  function path(points, color, alpha, width) {
    stroke(
      () => {
        for (const [x, y] of points) ctx.lineTo(x, y);
      },
      color,
      alpha,
      width,
    );
  }
  const routes = [
    [-5, 51, 34, 40],
    [34, 40, 77, 28],
    [-5, 51, -74, 41],
    [2, 48, 31, 30],
    [31, 30, 18, -34],
    [34, 40, 55, 25],
    [55, 25, 103, 1],
    [18, -34, 103, 1],
    [-47, -23, -5, 51],
    [-47, -23, -74, 41],
    [-5, 51, 79, 55],
    [79, 55, 122, 31],
    [103, 1, 140, 36],
    [140, 36, 151, -34],
    [151, -34, 103, 1],
    [140, 36, -123, 38],
    [-123, 38, -74, 41],
    [-99, 19, -74, 41],
    [-47, -23, -99, 19],
    [-123, 38, -99, 19],
  ];
  function draw() {
    if (!w || !h || !land) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const phone = lite;
    for (let i = 0; i < (phone ? 38 : 155); i++) {
      const [x, y, s, c] = particles[i];
      circle(
        (x * w + time * (1 + 3 * s)) % w,
        y * h + sin(time * 0.27 + x * 10) * 6,
        s * 1.05 + 0.3,
        c,
        (0.28 + 0.2 * sin(time * 0.7 + 30 * y)) * (light ? 0.65 : 1),
      );
    }
    ctx.translate(cx, cy);
    const scale = r / 146;
    ctx.scale(scale, scale);
    const R = 146;
    const yaw = -21 * degree + time * 0.014,
      tilt = 0.42,
      roll = -0.18;
    const co = cos(yaw),
      si = sin(yaw),
      a = cos(tilt),
      b = sin(tilt),
      u = cos(roll),
      v = sin(roll);
    function project(lon, lat) {
      let x = sin(lon * degree + yaw) * cos(lat * degree),
        z = cos(lon * degree + yaw) * cos(lat * degree);
      const y = -sin(lat * degree),
        dy = a * y + b * z;
      return [(x * u - dy * v) * R, (x * v + dy * u) * R, z * a - y * b];
    }
    halo(0, 0, 245, green, light ? 0.16 : 0.21);
    halo(-95, -99, 125, green, 0.52);
    halo(107, 80, 122, gold, 0.32);
    function orbit(i, front) {
      const tilt = [-0.32, 0.27, -0.58][i],
        rx = [268, 225, 213][i],
        ry = [60, 83, 98][i],
        col = i === 1 ? gold : green;
      ctx.save();
      ctx.rotate(tilt + 0.07 * sin(time * 0.15 + i));
      const start = front ? 0 : PI;
      if (i === 2) ctx.setLineDash([2, 6]);
      stroke(
        () => ctx.ellipse(0, 0, rx, ry, 0, start, start + PI),
        col,
        front ? 0.52 : 0.36,
        i === 2 ? 0.75 : 1,
      );
      if (i === 0)
        stroke(
          () => ctx.ellipse(0, 0, rx + 16, ry + 6, 0, start, start + PI),
          green,
          0.21,
          0.8,
        );
      ctx.setLineDash([]);
      for (let j = 0; j < 3; j++) {
        const phase =
          (i === 1 ? -1 : 1) * time * (0.16 + i * 0.042) +
          [0.62, 2.77, 4.8][i] +
          (j * tau) / 3;
        const q = ((phase % tau) + tau) % tau;
        if (q < PI !== front) continue;
        stroke(
          () => ctx.ellipse(0, 0, rx, ry, 0, q - 0.22, q),
          col,
          0.72,
          1.25,
        );
        node(rx * cos(q), ry * sin(q), col, j === 0 ? 1.32 : 0.74);
      }
      ctx.restore();
    }
    const layers = phone ? 2 : 3;
    for (let i = 0; i < layers; i++) orbit(i, false);
    if (!phone) {
      // Independent instrument arcs, in projected sphere coordinates.
      for (let j = 0; j < 12; j++) {
        const start = (tau * j) / 12 + time * 0.028;
        const radius = j % 2 ? 175 : 171;
        const tint = j % 4 === 0 ? gold : green;
        stroke(() => ctx.arc(0, 0, 155, start, start + 0.5), tint, 0.26, 0.8);
        stroke(
          () => ctx.arc(0, 0, radius, start, start + 0.33),
          tint,
          0.43,
          1.3,
        );
        stroke(
          () => ctx.arc(0, 0, radius, start + 0.34, start + 0.38),
          tint,
          0.85,
          2,
        );
        if (j % 3 === 1)
          stroke(
            () => ctx.arc(0, 0, 181, start, start + 0.21),
            green,
            0.35,
            0.65,
          );
      }
      for (let j = 0; j < 180; j++) {
        const q = (j * tau) / 180 + time * 0.011;
        if (sin(q * 4) < -0.84) continue;
        const len = j % 5 === 0 ? 7 : 3;
        path(
          [
            [cos(q) * 160, sin(q) * 160],
            [cos(q) * (160 + len), sin(q) * (160 + len)],
          ],
          cos(q - 0.84) > 0.68 ? gold : green,
          j % 5 === 0 ? 0.78 : 0.47,
          1,
        );
      }
    }
    const ocean = ctx.createRadialGradient(-11, -8, 20, 0, 0, R);
    for (const [stop, c] of [
      [0, "#030e0e"],
      [0.65, "#03231f"],
      [0.9, "#075341"],
      [0.98, "#099c72"],
      [1, "#56ffbd"],
    ])
      ocean.addColorStop(stop, c);
    circle(0, 0, R, ocean);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, tau);
    ctx.clip();
    halo(104, 89, 138, "#ee8e11", 0.36);
    halo(-64, -84, 114, "#00e89d", 0.32);
    function grid(from, to, projector) {
      stroke(
        () => {
          let pen = false;
          for (let i = from; i <= to; i += 5) {
            const [x, y, z] = projector(i);
            if (z > 0) {
              if (pen) ctx.lineTo(x, y);
              else ctx.moveTo(x, y);
            }
            pen = z > 0;
          }
        },
        "#76ffd1",
        0.23,
        0.58,
      );
    }
    for (let i = -75; i <= 75; i += 15) grid(-180, 180, (t) => project(t, i));
    for (let i = -180; i < 180; i += 15) grid(-90, 90, (t) => project(i, t));
    const gradient = ctx.createLinearGradient(-112, -121, 134, 92);
    for (const [k, c] of [
      [0, "#beffe6"],
      [0.22, "#32ffb9"],
      [0.54, "#03d995"],
      [0.7, "#72ffc1"],
      [0.81, "#ffd376"],
      [1, "#ffad32"],
    ])
      gradient.addColorStop(k, c);
    ctx.fillStyle = gradient;
    ctx.globalAlpha = 0.92;
    const size = phone ? 2.68 : 1.48;
    // Group projected dots into one fill instead of thousands of gradient draws.
    ctx.beginPath();
    for (let i = 0; i < land.length; i += 3) {
      const x = land[i] * co + land[i + 2] * si,
        z = land[i + 2] * co - land[i] * si,
        y = land[i + 1];
      if (z * a - y * b <= 0) continue;
      const dy = a * y + b * z;
      ctx.rect(
        (x * u - dy * v) * R - size * 0.5,
        (x * v + dy * u) * R - size * 0.5,
        size,
        size,
      );
    }
    ctx.fill();
    // Vary the intensity of the terrain without re-projecting the whole cloud.
    if (!phone) {
      ctx.beginPath();
      for (let i = 0; i < land.length; i += 69) {
        const x = land[i] * co + land[i + 2] * si,
          z = land[i + 2] * co - land[i] * si,
          y = land[i + 1];
        if (z * a - y * b < 0.1) continue;
        const dy = a * y + b * z;
        ctx.rect((x * u - dy * v) * R - 1, (x * v + dy * u) * R - 1, 1.7, 1.7);
      }
      ctx.fillStyle = "#fffccd";
      ctx.globalAlpha = 0.85;
      ctx.fill();
    }
    if (scanning) {
      const sweep = ((time * 120) % 350) - 175;
      const beam = ctx.createLinearGradient(0, sweep - 55, 0, sweep);
      beam.addColorStop(0, "#00e89d00");
      beam.addColorStop(1, "#5dffd888");
      ctx.fillStyle = beam;
      ctx.fillRect(-R, sweep - 55, 2 * R, 55);
      path(
        [
          [-R, sweep],
          [R, sweep],
        ],
        "#ceffef",
        1,
        2,
      );
    }
    ctx.restore();
    stroke(() => ctx.arc(0, 0, R, 0, tau), gradient, 0.93, 1.4);
    const cities = new Map();
    for (const [i, [p, q, m, n]] of routes.entries()) {
      const [x, y, z] = project(p, q),
        [X, Y, Z] = project(m, n);
      if (z < 0.02 || Z < 0.02) continue;
      const color = i % 2 === 0 ? "#ffca65" : "#aaffdc";
      const midX = (x + X) / 2,
        midY = (y + Y) / 2;
      const mx = midX * 1.22,
        my = midY - Math.hypot(X - x, Y - y) * 0.48;
      stroke(
        () => {
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(mx, my, X, Y);
        },
        color,
        0.9,
        1.2,
      );
      const t = (time * (0.17 + (i % 3) * 0.1) + i * 0.23) % 1;
      circle(
        (1 - t) ** 2 * x + 2 * (1 - t) * t * mx + t * t * X,
        (1 - t) ** 2 * y + 2 * (1 - t) * t * my + t * t * Y,
        1.65,
        "#fff9c5",
      );
      cities.set(p, [x, y]);
      cities.set(m, [X, Y]);
    }
    for (const [key, [x, y]] of cities) {
      const tint =
        key === 34 || key === -47 || key === 77 || key === 140 ? gold : green;
      stroke(
        () => ctx.arc(x, y, 5.5 + sin(time * 2 + key) * 1.1, 0, tau),
        tint,
        0.78,
        1,
      );
      node(x, y, tint, 1.1);
    }
    for (let i = 0; i < layers; i++) orbit(i, true);
    for (const [x, y, tint] of [
      [-99, -107, green],
      [116, 89, gold],
    ]) {
      const g = ctx.createLinearGradient(x - 62, y, x + 62, y);
      g.addColorStop(0, tint + "00");
      g.addColorStop(0.5, tint);
      g.addColorStop(1, tint + "00");
      path(
        [
          [x - 62, y],
          [x + 62, y],
        ],
        g,
        0.8,
        1,
      );
      halo(x, y, 48, tint, 0.46);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(4, 0.23);
      halo(0, 0, 19, tint, 0.85);
      ctx.restore();
      node(x, y, tint, 1.75);
    }
  }
  function tick(now) {
    const elapsed = now - last;
    if (elapsed >= 1000 / (lite ? 16 : 30) - 1) {
      if (last) time += Math.min(elapsed, 120) / 1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function restart() {
    cancelAnimationFrame(frame);
    last = 0;
    if (
      !w ||
      !h ||
      !visible ||
      document.hidden ||
      hero.hidden ||
      document.querySelector("dialog[open]")
    )
      return;
    draw();
    if (animated()) frame = requestAnimationFrame(tick);
  }
  button.onclick = () => {
    paused = !paused;
    try {
      localStorage.setItem("ws-motion", paused ? "off" : "on");
    } catch {}
    label();
    restart();
  };
  reduced.addEventListener("change", () => {
    label();
    restart();
  });
  document.addEventListener("visibilitychange", restart);
  const dialog = document.querySelector(".auth");
  if (dialog)
    new MutationObserver(restart).observe(dialog, {
      attributeFilter: ["open"],
    });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    restart();
  }).observe(canvas);
  let spotlight;
  document.addEventListener(
    "pointermove",
    (e) => {
      if (!animated() || !fine.matches || spotlight) return;
      spotlight = requestAnimationFrame(() => {
        const card = e.target.closest(".panel,.metric,.hero");
        if (card) {
          const rect = (card === hero ? canvas : card).getBoundingClientRect();
          card.style.setProperty("--mx", e.clientX - rect.left + "px");
          card.style.setProperty("--my", e.clientY - rect.top + "px");
        }
        spotlight = 0;
      });
    },
    { passive: true },
  );
  return (en, busy, isLight) => {
    scanning = busy;
    lang = en;
    light = isLight;
    label();
    restart();
  };
}
