import {
  createElement,
  Pause,
  Play,
  ChartNoAxesColumn,
  Activity,
  ArrowRight,
  ArrowUpRight,
  ArrowLeftRight,
  History,
  Globe,
  Sun,
  Moon,
  ScanLine,
  Clock3,
  Download,
  FileJson,
  RefreshCw,
  Network,
  Server,
  ShieldCheck,
  Search,
  LayoutGrid,
  Link,
  Gauge,
  ChevronRight,
  Trash2,
  Upload,
  Check,
  TriangleAlert,
  X,
  Timer,
  Layers,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  Cpu,
} from "lucide";
import { format, ms, size, passed, dash } from "./report.js";
import { summarize } from "./lighthouse.js";
import { levels, deviceName, labs } from "./assessment.js";
import {
  accountUI,
  identity,
  accountRequest,
  sessionHeaders,
  resetIdentity,
} from "./account.js";
import { createScene } from "./scene.js";
import { counter, emblem } from "./visuals.js";
import { series } from "./trends.js";
const $ = (id) => document.getElementById(id);
function el(tag, cls, ...children) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...children.filter((v) => v !== undefined && v !== null));
  return n;
}
const icon = (node, width = 18) =>
  createElement(node, {
    width,
    height: width,
    "stroke-width": 1.8,
    "aria-hidden": "true",
  });
function button(label, symbol, fn, cls = "", compact = false) {
  const b = el(
    "button",
    cls,
    symbol && icon(symbol, 17),
    compact ? null : label,
  );
  b.type = "button";
  b.onclick = fn;
  if (compact) {
    b.setAttribute("aria-label", label);
    b.title = label;
  }
  return b;
}
function read(key, def) {
  try {
    return JSON.parse(localStorage.getItem("ws2-" + key)) ?? def;
  } catch {
    return def;
  }
}
function write(key, value) {
  try {
    localStorage.setItem("ws2-" + key, JSON.stringify(value));
  } catch {
    message("storage");
  }
}
let en = read("lang", "tr") === "en",
  light = read("light", false);
const t = (tr, eng) => (en ? eng : tr);
const names = () => [
  t("Site analizi", "Site analysis"),
  t("Karşılaştır", "Compare"),
  t("Geçmiş", "History"),
];
const account = accountUI({ el, t, icon, button });
const scene = createScene($("motion"), (paused) =>
  icon(paused ? Play : Pause, 14),
);
let historyLoadFailed = false;
const stored = identity.name
  ? await accountRequest("history").catch(() => {
      historyLoadFailed = true;
      return [];
    })
  : identity.required
    ? []
    : read("reports", []);
let history = Array.isArray(stored)
  ? stored
      .filter((d) => {
        try {
          new URL(d.url);
          format(d, en);
          return !!d.id;
        } catch {
          return false;
        }
      })
      .slice(0, 20)
  : [];
const sample = await fetch("/sample.json")
  .then((r) => r.json())
  .catch(() => null);
let current = history[0] || sample,
  pair = [],
  mode = 0,
  tab = 0,
  controller = null,
  notice = historyLoadFailed || identity.offline ? "service" : "",
  inputs = ["", ""],
  single = current?.id ? current.initial : "";
let config = read("crawl", { depth: 1, limit: 8 }),
  progress = [],
  expanded = false;
if (
  !Number.isInteger(config.depth) ||
  config.depth < 1 ||
  config.depth > 3 ||
  !Number.isInteger(config.limit) ||
  config.limit < 1 ||
  config.limit > 24
)
  config = { depth: 1, limit: 8 };
function optionsPanel() {
  const host = $("options");
  const compact = !expanded && (mode === 0 ? !!current?.id : pair.length > 0);
  $("hero").classList.toggle("compact", compact);
  host.replaceChildren();
  const summary = el(
    "summary",
    "",
    icon(SlidersHorizontal, 15),
    t("Tarama ayarları", "Crawl settings"),
  );
  const details = el("details", "", summary);
  const settings = el("div", "settings-row");
  for (const [name, label, max] of [
    ["depth", t("Derinlik", "Depth"), 3],
    ["limit", t("Bağlantı sınırı", "Link limit"), 24],
  ]) {
    const s = el("select");
    s.id = name;
    s.disabled = !!controller;
    for (let i = 1; i <= max; i++) s.add(new Option(String(i), String(i)));
    s.value = String(config[name]);
    s.onchange = () => {
      config[name] = +s.value;
      write("crawl", config);
    };
    settings.append(el("label", "", label, s));
  }
  details.append(
    settings,
    el(
      "p",
      "",
      t(
        "Aynı kaynakta, en fazla 48 HTTP isteği. 1. seviye doğrudan bağlantılardır.",
        "Same origin only, up to 48 HTTP requests. Level 1 covers direct links.",
      ),
    ),
  );
  host.append(details);
  if ((mode === 0 && current?.id) || (mode === 1 && pair.length))
    host.append(
      button(
        compact ? t("Genişlet", "Expand") : t("Daralt", "Collapse"),
        compact ? ChevronDown : ChevronUp,
        () => {
          expanded = compact;
          render();
        },
        "inline",
      ),
    );
}
function renderProgress() {
  const box = $("stages");
  box.replaceChildren();
  if (!controller || !progress.length) return;
  const labels = {
    start: t("Başlatılıyor", "Starting"),
    dns: "DNS",
    http: "HTTP / TLS",
    inspect: t("Kaynak ve teknoloji", "Source and technology"),
    links: t("Bağlantılar ve DNS kayıtları", "Links and DNS records"),
    chrome: t("Tarayıcı", "Browser"),
    mobile: t("Mobil ölçüm", "Mobile audit"),
    desktop: t("Masaüstü ölçümü", "Desktop audit"),
    report: t("Rapor", "Report"),
    done: t("Tamamlandı", "Complete"),
  };
  for (const [i, state] of progress.entries()) {
    const p = el("progress", "stage-progress");
    p.max = state.steps.length;
    p.value = state.steps.indexOf(state.stage) + 1;
    const name =
      (progress.length > 1 ? i + 1 + " · " : "") +
      labels[state.stage] +
      (Number.isInteger(state.count) ? " · " + state.count : "");
    p.setAttribute("aria-label", name);
    const track = el(
      "div",
      "track",
      p,
      ...state.steps.map((_, index) => el("i", index < p.value ? "lit" : "")),
    );
    box.append(
      el(
        "div",
        "step",
        el("span", "", name),
        track,
        el("span", "sequence", p.value + " / " + p.max),
      ),
    );
  }
}
async function streamed(path, url, signal, index = 0, extra = {}) {
  const response = await fetch("/api/" + path, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/x-ndjson",
      ...sessionHeaders(),
    },
    body: JSON.stringify({ url, ...extra }),
  });
  if (!response.ok) {
    const { error } = await response.json();
    if (error === "session") resetIdentity();
    throw Error(error);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    pending += value;
    const parts = pending.split("\n");
    pending = parts.pop();
    for (const line of parts) {
      const item = JSON.parse(line);
      signal.throwIfAborted();
      if (item.error === "session") resetIdentity();
      if (item.error) throw Error(item.error);
      if (item.result) {
        progress[index].stage = "done";
        progress[index].count = null;
        renderProgress();
        return item.result;
      }
      Object.assign(progress[index], { stage: item.stage, count: item.count });
      renderProgress();
    }
  }
  throw Error("failed");
}
function rating({ score, weight }) {
  return el(
    "div",
    "overall",
    ring(score),
    el(
      "div",
      "",
      el("strong", "rating-name", t("Genel puan", "Overall score")),
      el("div", "small", t("Kapsam", "Coverage") + " · " + weight + "/100"),
    ),
  );
}
function overview(f) {
  const { score, groups, issues, formula, criteria } = f.analysis;

  const details = el(
    "details",
    "calculation",
    el("summary", "", t("Nasıl hesaplanır?", "How is it scored?")),
    el("p", "muted", formula + " " + criteria),
  );
  details.append(
    rows(
      groups.map((g) => [
        g.name,
        (g.total
          ? g.points + " / " + g.total + " · " + g.score + "/100"
          : dash) +
          "  ·  " +
          t("Ağırlık ", "Weight ") +
          g.weight,
      ]),
    ),
  );
  if (score === null) details.append(el("p", "small", f.note));
  const content = panel(
    t("Sorun dağılımı", "Issues by priority"),
    ChartNoAxesColumn,
  );
  content.classList.add("scorecard");
  const counts = levels(en).map((label, i) => {
    const count = issues.filter((x) => x.level === i).length;
    const bar = el("progress", "bar");
    bar.max = issues.length || 1;
    bar.value = count;
    bar.setAttribute("aria-label", label);
    return el(
      "div",
      "count",
      el("span", "", label),
      bar,
      el("strong", ["red", "amber", "blue"][i], counter(count)),
    );
  });
  content.append(
    el("div", "counts", ...counts),
    button(
      t("Sorun merkezi", "Issue center") + " (" + issues.length + ")",
      TriangleAlert,
      () => selectTab(6),
      "soft",
    ),
    details,
  );
  return content;
}
function issueCenter(f) {
  const p = panel(t("Sorun merkezi", "Issue center"), TriangleAlert);
  const list = el("div", "findings");
  const select = el("select");
  select.setAttribute("aria-label", t("Öncelik", "Priority"));
  select.add(new Option(t("Tüm öncelikler", "All priorities"), "all"));
  levels(en).forEach((v, i) => select.add(new Option(v, String(i))));
  const refresh = () => {
    list.replaceChildren();
    for (const x of f.analysis.issues) {
      if (select.value !== "all" && +select.value !== x.level) continue;
      const item = el(
        "details",
        "finding",
        el(
          "summary",
          "",
          el("span", ["red", "amber", "blue"][x.level], x.severity),
          x.name,
        ),
        rows([
          [t("Gözlem", "Evidence"), x.evidence],
          [t("Teknik açıklama", "Explanation"), x.technical],
          [t("Etkisi", "Impact"), x.impact],
          [t("Çözüm", "Action"), x.fix],
        ]),
      );
      item.open = !list.childElementCount;
      list.append(item);
    }
    if (!list.childElementCount)
      list.append(
        el(
          "p",
          "muted",
          t("Bu seçimde sorun bulunmadı.", "No findings for this selection."),
        ),
      );
  };
  select.onchange = refresh;
  refresh();
  p.append(select, list);
  return p;
}
const trend = { url: "", key: "TTFB", device: "mobile" };
function historyChart() {
  const p = panel(t("Performans değişimi", "Performance trends"), TrendingUp);
  const sites = [...new Set(history.map((d) => d.url))];
  if (!sites.includes(trend.url)) trend.url = sites[0];
  const controls = el("div", "chooser"),
    graph = el("div", "plot");
  const select = (key, label, values) => {
    const n = el("select");
    n.setAttribute("aria-label", label);
    n.id = "trend-" + key;
    for (const [value, name] of values) n.add(new Option(name, value));
    n.value = trend[key];
    n.onchange = () => {
      trend[key] = n.value;
      update();
    };
    controls.append(n);
    return n;
  };
  select(
    "url",
    t("Sayfa", "Page"),
    sites.map((x) => [x, x]),
  );
  select("key", t("Metrik", "Metric"), [
    ["TTFB", "TTFB"],
    ["DNS", "DNS"],
    ["bytes", t("Yanıt boyutu", "Body size")],
    ["performance", t("Lighthouse puanı", "Lighthouse score")],
    ...["FCP", "LCP", "CLS", "Speed Index", "TBT"].map((k) => [k, k]),
  ]);
  const device = select(
    "device",
    t("Cihaz", "Device"),
    ["mobile", "desktop"].map((x) => [x, deviceName(x, en)]),
  );
  function update() {
    graph.replaceChildren();
    device.hidden = ["TTFB", "DNS", "bytes"].includes(trend.key);
    const points = series(history, trend.url, trend.key, trend.device);
    const unit =
      trend.key === "bytes"
        ? " B"
        : ["performance", "CLS"].includes(trend.key)
          ? ""
          : " ms";
    const values = points.map((x) => x.value);
    const date = (x) => new Date(x.date).toLocaleString(en ? "en-GB" : "tr-TR");
    if (points.length < 2)
      graph.append(
        el(
          "p",
          "muted",
          t(
            "Grafik için aynı sayfada bu metrikle en az iki ölçüm gerekli.",
            "A chart needs two measurements of this metric for the same page.",
          ),
        ),
      );
    else {
      const delta = values.at(-1) - values[0];
      graph.append(
        el(
          "div",
          "change" +
            (delta && (trend.key === "performance" ? delta < 0 : delta > 0)
              ? " increase-cost"
              : ""),
          values[0] +
            unit +
            " → " +
            values.at(-1) +
            unit +
            "  (" +
            (delta > 0 ? "+" : "") +
            Number(delta.toFixed(3)) +
            unit +
            ")",
        ),
      );
      const max = Math.max(...values);
      const make = (tag, attrs) => {
        const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
        for (const [key, v] of Object.entries(attrs)) n.setAttribute(key, v);
        return n;
      };
      const svg = make("svg", {
        preserveAspectRatio: "none",
        viewBox: "0 0 760 145",
        "aria-hidden": "true",
      });
      const coords = values.map((v, i) => [
        12 + (736 * i) / (values.length - 1),
        max ? 132 - (118 * v) / max : 132,
      ]);
      const gradient = make("linearGradient", {
        id: "trend-fill",
        x1: 0,
        x2: 0,
        y1: 0,
        y2: 1,
      });
      for (const [offset, opacity] of [
        [0, 0.28],
        [1, 0.01],
      ])
        gradient.append(
          make("stop", {
            offset,
            "stop-color": "currentColor",
            "stop-opacity": opacity,
          }),
        );
      const line = coords.map((x) => x.join(",")).join(" ");
      svg.append(
        gradient,
        make("polygon", {
          points: "12,132 " + line + " 748,132",
          fill: "url(#trend-fill)",
        }),
      );
      for (const y of [14, 73, 132])
        svg.append(
          make("path", { d: "M12 " + y + "H748", stroke: "var(--line)" }),
        );
      svg.append(
        make("polyline", {
          pathLength: 1,
          "stroke-dasharray": 1,
          points: line,
          fill: "none",
          stroke: "currentColor",
          "stroke-width": 3,
        }),
      );
      coords.forEach(([cx, cy], i) => {
        const point = make("circle", {
          cx,
          cy,
          r: 5,
          fill: "currentColor",
          "vector-effect": "non-scaling-stroke",
        });
        const title = make("title", {});
        title.textContent = date(points[i]) + " · " + values[i] + unit;
        point.append(title);
        svg.append(point);
      });
      const scale = el(
        "div",
        "scale",
        ...(max ? [max, max / 2, 0] : [0]).map((v) =>
          el("span", "", Number(v.toFixed(4)) + unit),
        ),
      );
      scale.setAttribute("aria-hidden", "true");
      graph.append(
        el("div", "trace", scale, svg),
        el(
          "div",
          "axis",
          el("span", "", date(points[0])),
          el("span", "", date(points.at(-1))),
        ),
      );
    }
    if (points.length)
      graph.append(
        el(
          "details",
          "measurements",
          el(
            "summary",
            "",
            t("Ölçümler", "Measurements") + " · " + points.length,
          ),
          rows(points.map((x) => [date(x), x.value + unit + " " + x.source])),
        ),
      );
  }
  update();
  p.append(controls, graph);
  return p;
}

function remember(items) {
  history = [
    ...items,
    ...history.filter((d) => !items.some((x) => x.id === d.id)),
  ].slice(0, 20);
  if (!identity.name && !identity.required) write("reports", history);
}
function message(code = "") {
  notice = code;
  const msgs = {
    service: t(
      "Servise ulaşılamadı. Sayfayı yenileyerek tekrar dene.",
      "Service unavailable. Reload the page to retry.",
    ),
    session: t(
      "Oturum değişti. Yeniden giriş yap.",
      "Your session changed. Sign in again.",
    ),
    missing: t(
      "Kayıt bulunamadı. Sayfayı yenile.",
      "Report not found. Reload the page.",
    ),
    settings: t("Tarama sınırlarını kontrol et.", "Check crawl settings."),
    chrome: t(
      "Tarayıcı başlatılamadı. CHROME_PATH değerini kontrol et.",
      "Browser launch failed. Check CHROME_PATH.",
    ),
    local: t(
      "Lighthouse ölçümü tamamlanamadı. Son adresi ve erişimi kontrol et.",
      "Lighthouse could not complete. Check the final URL and access.",
    ),
    budget: t("Tarayıcı ağ bütçesi doldu.", "Browser network budget reached."),
    running: t("Yerel Lighthouse çalışıyor…", "Running local Lighthouse…"),
    invalid: t(
      "Geçerli bir HTTP veya HTTPS adresi gir.",
      "Enter a valid HTTP or HTTPS address.",
    ),
    blocked: t(
      "Yerel, özel ve ayrılmış adresler desteklenmiyor.",
      "Local, private and reserved addresses are blocked.",
    ),
    failed: t(
      "Siteye ulaşılamadı. Adresi ve bağlantını kontrol et.",
      "Could not reach the site. Check the address and connection.",
    ),
    timeout: t("Süre doldu. Yeniden dene.", "Request timed out. Please retry."),
    busy: t(
      "İstek sınırına ulaşıldı. Biraz sonra tekrar dene.",
      "Request limit reached. Try again shortly.",
    ),
    tls: t("Güvenli TLS bağlantısı doğrulanamadı.", "TLS verification failed."),
    dns: t(
      "DNS sorgusunda kullanılabilir IPv4 adresi bulunamadı.",
      "DNS returned no usable IPv4 address.",
    ),
    redirects: t("Üç yönlendirme sınırı aşıldı.", "Exceeded three redirects."),
    large: t("İstek boyutu çok büyük.", "Request too large."),
    quota: t(
      "Google PageSpeed kotası doldu. Lighthouse JSON raporunu içe aktarabilirsin.",
      "Google PageSpeed quota exceeded. Import a Lighthouse JSON report instead.",
    ),
    psi: t(
      "PageSpeed ölçümü alınamadı. Aynı URL için Lighthouse JSON dosyası kullanabilirsin.",
      "PageSpeed unavailable. You can import Lighthouse JSON for the same URL.",
    ),
    report: t(
      "Aynı sayfaya ait geçerli bir Lighthouse JSON raporu seç (en fazla 16 MiB).",
      "Choose a valid Lighthouse JSON report for this exact page (up to 16 MiB).",
    ),
    storage: t("Tarayıcıya kaydedilemedi.", "Browser storage unavailable."),
    export: t("Rapor indirilemedi.", "Report download failed."),
    loading: t(
      "DNS, TLS, sayfa ve bağlantılar inceleniyor…",
      "Checking DNS, TLS, page and links…",
    ),
    importing: t("Rapor içe aktarılıyor…", "Importing report…"),
    measuring: t(
      "Google PageSpeed ölçümü sürüyor…",
      "Running Google PageSpeed…",
    ),
    pdf: t("PDF hazırlanıyor…", "Preparing PDF…"),
  };
  $("message").className = [
    "loading",
    "measuring",
    "importing",
    "running",
    "pdf",
  ].includes(code)
    ? "loading"
    : "error";
  $("message").textContent = code ? msgs[code] || msgs.failed : "";
}
function navigate(i) {
  if (i === 2 && account.requiresLogin()) return;
  controller?.abort();
  controller = null;
  mode = i;
  message();
  render();
  if (i === 2 && identity.name) {
    const box = el("p", "muted", t("Geçmiş yükleniyor…", "Loading history…"));
    $("view").replaceChildren(box);
    accountRequest("history")
      .then((records) => {
        if (!box.isConnected) return;
        history = records;
        if (current?.id) {
          const previous = history.find((d) => d.id === current.id);
          current = previous || history[0] || sample;
          if (!previous) {
            single = current?.id ? current.initial : "";
            tab = 0;
          }
        }
        pair = pair.map((item) => history.find((d) => d.id === item.id));
        if (pair.some((item) => !item)) {
          pair = [];
          inputs = ["", ""];
        }
        draw();
      })
      .catch(() => {
        if (box.isConnected) {
          box.remove();
          message("service");
        }
      });
  }
}
function render() {
  document.documentElement.lang = en ? "en" : "tr";
  document.documentElement.dataset.theme = light ? "light" : "dark";
  document.title = "WebScope · " + names()[mode];
  $("nav").replaceChildren(
    ...names().map((label, i) => {
      const b = button(
        label,
        [ScanLine, ArrowLeftRight, History][i],
        () => navigate(i),
        mode === i ? "selected" : "",
      );
      if (mode === i) b.setAttribute("aria-current", "page");
      return b;
    }),
  );
  const lang = button(en ? "EN" : "TR", Globe, () => {
    en = !en;
    write("lang", en ? "en" : "tr");
    render();
    $("lang").focus();
  });
  lang.id = "lang";
  lang.setAttribute(
    "aria-label",
    en ? "EN · Türkçeye geç" : "TR · Switch to English",
  );
  const theme = button(
    light ? t("Koyu tema", "Dark mode") : t("Açık tema", "Light mode"),
    light ? Moon : Sun,
    () => {
      light = !light;
      write("light", light);
      render();
      $("theme").focus();
    },
    "",
    true,
  );
  theme.id = "theme";
  $("settings").replaceChildren(
    lang,
    el("i", "divider"),
    theme,
    account.control(),
  );
  $("hero").hidden = mode === 2;
  $("headline").replaceChildren(
    mode === 0 ? t("Web siteni ", "Website ") : t("Siteleri ", "Compare "),
    el(
      "span",
      "",
      mode === 0 ? t("analiz et", "analysis") : t("karşılaştır", "websites"),
    ),
  );
  document.body.dataset.view = ["analysis", "compare", "history"][mode];
  $("hero").classList.toggle("busy", !!controller);
  scene(en, !!controller, light);
  $("intro").textContent =
    mode === 0
      ? t(
          "Performans, SEO ve güvenlik sorunlarını tek raporda gör.",
          "Review performance, SEO and security in a single report.",
        )
      : t(
          "İki sitenin teknik ölçümlerini yan yana incele.",
          "Measure two websites side by side.",
        );
  $("fields").replaceChildren(
    ...(mode === 1 ? inputs : [single]).map((value, i) => {
      const n = el("input");
      n.type = "text";
      n.inputMode = "url";
      n.autocomplete = "off";
      n.spellcheck = false;
      n.readOnly = !!controller;
      n.required = true;
      n.maxLength = 2048;
      n.value = value;
      n.id = i ? "second" : "url";
      n.placeholder =
        mode === 1
          ? ["https://example.com", "https://example.org"][i]
          : t("Web sitesi URL’sini girin", "Enter website URL");
      n.setAttribute(
        "aria-label",
        t("Site adresi", "Site URL") + " " + (i + 1),
      );
      n.oninput = () => {
        if (mode === 1) inputs[i] = n.value;
        else single = n.value;
      };
      return el("div", "field", icon(Link, 21), n);
    }),
  );
  $("submit").replaceChildren(
    controller
      ? t("İptal", "Cancel")
      : mode === 0
        ? t("Analiz et", "Analyze")
        : names()[1],
    icon(controller ? X : ArrowRight, 18),
  );
  $("submit").formNoValidate = !!controller;
  $("hint").replaceChildren();
  if (mode === 0) {
    const b = button(
      "example.com",
      null,
      () => {
        single = "https://example.com";
        $("url").value = single;
        $("scan").requestSubmit();
      },
      "inline",
    );
    b.append(icon(ArrowUpRight, 14));
    b.disabled = !!controller;
    $("hint").append(t("Örnek dene", "Try an example"), b);
  } else {
    $("hint").append(
      t(
        "Her iki adres de yeniden analiz edilir.",
        "Both sites will be scanned again.",
      ),
    );
  }
  $("footer").textContent = identity.name
    ? t("Geçmiş hesabında saklanır.", "History is saved to your account.")
    : identity.required
      ? t("Analiz için giriş yap.", "Sign in to analyze a site.")
      : t(
          "Geçmiş bu tarayıcıda saklanır.",
          "History is stored in this browser.",
        );
  optionsPanel();
  renderProgress();
  message(notice);
  draw();
}
$("scan").onsubmit = (e) => {
  e.preventDefault();
  if (controller) {
    navigate(mode);
    return;
  }
  run(mode === 0 ? [single] : [...inputs]);
};
document.querySelector(".brand").onclick = (e) => {
  e.preventDefault();
  navigate(0);
  $("url").focus();
};
async function api(path, url, signal, id) {
  const response = await fetch("/api/" + path, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", ...sessionHeaders() },
    body: JSON.stringify({ url, id }),
  });
  const d = await response.json();
  if (d.error === "session") resetIdentity();
  if (!response.ok) throw Error(d.error);
  return d;
}
async function run(urls) {
  if (controller || account.requiresLogin()) return;
  const task = (controller = new AbortController());
  progress = urls.map(() => ({
    stage: "start",
    steps: ["start", "dns", "http", "inspect", "links", "report", "done"],
  }));
  message("loading");
  render();
  try {
    const items = await Promise.all(
      urls.map(async (url, i) => ({
        id: crypto.randomUUID(),
        ...(await streamed("analyze", url, task.signal, i, config)),
      })),
    );
    if (task.signal.aborted) return;
    expanded = false;
    if (items.length === 1) {
      current = items[0];
      single = current.initial;
      tab = 0;
    } else pair = items;
    message();
    remember(items);
  } catch (e) {
    if (!task.signal.aborted) message(e.message);
    task.abort();
  } finally {
    if (controller === task) {
      controller = null;
      render();
      if (!notice) $("reportTitle")?.focus({ preventScroll: true });
    }
  }
}
async function lighthouse(d, file, device) {
  if (controller || account.requiresLogin()) return;
  const task = (controller = new AbortController());
  let result;
  progress = device
    ? [
        {
          stage: "start",
          steps: ["start", "dns", "chrome", device, "report", "done"],
        },
      ]
    : [];
  message(file ? "importing" : device ? "running" : "measuring");
  render();
  try {
    if (file) {
      if (file.size > 16 * 1024 * 1024) throw Error("report");
      result = summarize(JSON.parse(await file.text()), d.url);
      if (identity.name && d.id)
        result = await accountRequest("history/lab", { id: d.id, lab: result });
    } else if (device)
      result = await streamed("local", d.url, task.signal, 0, {
        device,
        id: d.id,
      });
    else result = await api("lighthouse", d.url, task.signal, d.id);
    if (task.signal.aborted) return;
    d.labs = Object.fromEntries([...labs(d), result].map((r) => [r.device, r]));
    d.lighthouse = result;
    message();
    if (d.id) remember([d]);
  } catch (e) {
    if (!task.signal.aborted) message(file ? "report" : e.message);
  } finally {
    if (controller === task) {
      controller = null;
      render();
    }
  }
}
function download(bytes, type, ext) {
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = "webscope-" + Date.now() + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function exportData(d) {
  const f = format(d, en);
  return {
    ...d,
    seo: f.seo,
    security: f.security,
    analysis: f.analysis,
    language: en ? "en" : "tr",
  };
}
function exportsFor(items) {
  const json = button("JSON", FileJson, () =>
    download(
      JSON.stringify(
        items.length === 1 ? exportData(items[0]) : items.map(exportData),
        null,
        2,
      ),
      "application/json",
      "json",
    ),
  );
  const pdf = button(
    t("PDF indir", "Download PDF"),
    Download,
    async () => {
      pdf.disabled = true;
      message("pdf");
      try {
        const { makePDF } = await import("/pdf.js");
        const bytes = await makePDF(
          items.map((d) => ({ ...format(d, en), url: d.url })),
        );
        download(bytes, "application/pdf", "pdf");
        message();
      } catch {
        message("export");
      } finally {
        pdf.disabled = false;
      }
    },
    "soft",
  );
  json.disabled = pdf.disabled = !!controller;
  return [json, pdf];
}
function rows(items) {
  return el(
    "dl",
    "rows",
    ...items.map(([key, value]) =>
      el("div", "row", el("dt", "", key), el("dd", "", value ?? dash)),
    ),
  );
}
function panel(label, symbol, ...content) {
  return el(
    "article",
    "panel",
    el("h3", "", icon(symbol, 19), label),
    ...content,
  );
}
function showReport(d, index = 0) {
  current = d;
  single = d.initial;
  tab = index;
  navigate(0);
}
function title(text) {
  const n = el("h2", "", text);
  n.id = "reportTitle";
  n.tabIndex = -1;
  return n;
}
function historyView() {
  const view = $("view");
  view.append(
    el(
      "div",
      "head",
      el(
        "div",
        "identity",
        el("div", "siteicon", icon(History, 26)),
        title(t("Analiz geçmişi", "Analysis history")),
      ),
    ),
    el(
      "p",
      "muted",
      identity.name
        ? t("Bu hesaba ait son 20 analiz.", "Last 20 analyses on this account.")
        : t(
            "Bu tarayıcıdaki son 20 analiz.",
            "Last 20 analyses in this browser.",
          ),
    ),
  );
  if (!history.length) {
    view.append(
      el(
        "div",
        "panel empty",
        icon(History, 42),
        el("h3", "", t("Henüz analiz yok", "No analyses yet")),
        el(
          "p",
          "muted",
          t(
            "Ölçümlerini ve zaman içindeki değişimleri burada görebilirsin.",
            "Track your reports and changes over time here.",
          ),
        ),
        button(
          t("İlk analizi başlat", "Start your first analysis"),
          ArrowRight,
          () => navigate(0),
          "soft",
        ),
      ),
    );
    return;
  }
  view.append(historyChart());
  const list = el("div", "panel list");
  for (const d of history) {
    const open = button(d.url, Globe, () => showReport(d), "open");
    open.append(el("small", "", format(d, en).date));
    const del = button(
      t("Kaydı sil", "Delete entry") + " " + d.url,
      Trash2,
      async () => {
        if (identity.name) {
          try {
            del.disabled = true;
            await accountRequest("history/delete", { id: d.id });
          } catch (e) {
            message(e.message);
            del.disabled = false;
            return;
          }
        }
        history = history.filter((x) => x.id !== d.id);
        if (!identity.name && !identity.required) write("reports", history);
        if (current?.id === d.id) {
          current = history[0] || sample;
          single = "";
          tab = 0;
        }
        if (pair.some((item) => item.id === d.id)) {
          pair = [];
          inputs = ["", ""];
        }
        draw();
      },
      "",
      true,
    );
    const comp = button(
      t("Karşılaştır", "Compare"),
      ArrowLeftRight,
      () => {
        inputs = [d.initial, ""];
        pair = [];
        navigate(1);
        $("second").focus();
      },
      "",
      true,
    );
    list.append(
      el(
        "div",
        "entry",
        open,
        el("span", "muted", "HTTP " + d.status + " · " + ms(d.ttfb)),
        comp,
        del,
      ),
    );
  }
  view.append(list);
}
function compareView() {
  const view = $("view");
  if (!pair.length) {
    if (history.length < 2) {
      const guide = panel(
        t("Karşılaştırma kapsamı", "Comparison metrics"),
        ArrowLeftRight,
      );
      guide.append(
        el(
          "div",
          "scope",
          ...[
            [Gauge, t("Performans", "Performance"), "TTFB · DNS · Lighthouse"],
            [
              Search,
              "SEO",
              t("Sayfa kontrolleri ve bağlantılar", "Page checks and links"),
            ],
            [
              ShieldCheck,
              t("Güvenlik", "Security"),
              t("HTTP başlıkları ve TLS", "HTTP headers and TLS"),
            ],
          ].map(([sym, name, description]) =>
            el(
              "div",
              "",
              icon(sym, 22),
              el("strong", "", name),
              el("span", "muted", description),
            ),
          ),
        ),
      );
      view.append(guide);
    }
    if (history.length >= 2) {
      const choose = [0, 1].map((i) => {
        const s = el("select");
        s.setAttribute("aria-label", t("Kayıt", "Report") + " " + (i + 1));
        for (const d of history)
          s.add(new Option(d.url + " · " + format(d, en).date, d.id));
        s.selectedIndex = i;
        return s;
      });
      view.append(
        panel(
          t("Geçmişten karşılaştır", "Compare saved reports"),
          History,
          el(
            "div",
            "chooser",
            ...choose,
            button(
              names()[1],
              ArrowLeftRight,
              () => {
                pair = choose.map((s) => history.find((x) => x.id === s.value));
                inputs = pair.map((d) => d.initial);
                render();
              },
              "soft",
            ),
          ),
        ),
      );
    }
    return;
  }
  const reset = button(
    t("Yeni karşılaştırma", "New comparison"),
    RefreshCw,
    () => {
      pair = [];
      inputs = ["", ""];
      render();
      $("url").focus();
    },
    "",
    true,
  );
  reset.disabled = !!controller;
  const table = el("table"),
    thead = el("thead"),
    tbody = el("tbody");
  const top = el(
    "tr",
    "",
    el("th", "", t("Ölçüm", "Metric")),
    ...pair.map((d) =>
      el(
        "th",
        "",
        button(d.url, ArrowUpRight, () => showReport(d), "open"),
      ),
    ),
  );
  thead.append(top);
  table.append(thead, tbody);
  const reports = new Map(pair.map((d) => [d, format(d, en)]));
  for (const [label, fn] of [
    [
      t("Genel puan", "Overall score"),
      (d) => {
        const { score, weight } = reports.get(d).analysis;
        if (score == null) return dash;
        return el(
          "div",
          "comparison-score",
          ring(score),
          el("small", "", t("Kapsam", "Coverage") + " · " + weight + "/100"),
        );
      },
    ],
    [t("Tarih", "Date"), (d) => reports.get(d).date],
    [t("Sorunlar", "Issues"), (d) => reports.get(d).analysis.issues.length],
    ["HTTP", (d) => d.status],
    ["TTFB", (d) => ms(d.ttfb)],
    ["DNS", (d) => ms(d.dns.ms)],
    [t("Yanıt boyutu", "Body size"), size],
    ["TLS", (d) => d.cert?.protocol],
    ["SEO", (d) => passed(d.seo)],
    [t("Güvenlik", "Security"), (d) => passed(d.security)],
    [
      t("Bozuk / kontrol edilen", "Broken / checked"),
      (d) => d.links.broken + " / " + d.links.items.length,
    ],
    ...["mobile", "desktop"]
      .filter((device) =>
        pair.some((d) => labs(d).some((l) => l.device === device)),
      )
      .flatMap((device) => [
        ...reports
          .get(pair[0])
          .scores.map(([name], i) => [
            "Lighthouse · " + deviceName(device, en) + " · " + name,
            (d) =>
              labs(d).find((l) => l.device === device)?.scores[
                ["performance", "accessibility", "best-practices", "seo"][i]
              ],
          ]),
        ...["LCP", "CLS", "FCP", "Speed Index", "TBT"].map((key) => [
          deviceName(device, en) + " · " + key,
          (d) => {
            const n = labs(d).find((x) => x.device === device)?.metrics[key];
            return key === "CLS" ? n : ms(n);
          },
        ]),
      ]),
  ]) {
    tbody.append(
      el(
        "tr",
        "",
        el("th", "", label),
        ...pair.map((d) => el("td", "", fn(d) ?? dash)),
      ),
    );
  }
  view.append(
    el(
      "div",
      "head",
      title(t("Karşılaştırma", "Comparison")),
      el("div", "actions", reset, ...exportsFor(pair)),
    ),
    el("div", "panel comparison", table),
  );
}

function ring(n) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 82 82");
  svg.setAttribute("aria-hidden", "true");
  for (const value of [100, n ?? 0]) {
    const c = document.createElementNS(ns, "circle");
    for (const [k, v] of Object.entries({
      cx: 41,
      cy: 41,
      r: 36,
      pathLength: 100,
      "stroke-dasharray": value + " 100",
    }))
      c.setAttribute(k, v);
    svg.append(c);
  }
  return el(
    "div",
    "ring " +
      (n == null ? "muted" : n >= 90 ? "mint" : n >= 50 ? "amber" : "red"),
    svg,
    el("strong", "", counter(n ?? dash)),
  );
}
function lighthousePanel(d, f) {
  const p = panel("Lighthouse", Gauge);
  if (controller && ["running", "measuring", "importing"].includes(notice)) {
    const pending = el("div", "lab-loading placeholder");
    pending.setAttribute("aria-hidden", "true");
    p.append(pending);
  }
  let details;
  if (d.lighthouse) {
    p.append(
      el(
        "div",
        "gauges",
        ...f.scores.map(([label, n]) => el("div", "", ring(n), label)),
      ),
    );
    p.append(el("p", "small", f.lighthouse[0][1] + " · " + f.lighthouse[1][1]));
    if (tab === 5) {
      const wrap = el("div", "lab-grid");
      for (const [name, entries] of f.labRows)
        wrap.append(el("div", "", el("h4", "", name), rows(entries)));
      details = wrap;
    }
  }
  if (tab !== 5 && d.lighthouse) {
    const b = button(
      t("Ayrıntılar", "Details"),
      null,
      () => selectTab(5),
      "inline",
    );
    b.append(icon(ChevronRight, 14));
    p.querySelector("h3").append(b);
  } else {
    const input = el("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.hidden = true;
    input.onchange = () => {
      if (input.files[0]) lighthouse(d, input.files[0]);
    };
    const measure = button(
      t("PageSpeed ile ölç", "Run PageSpeed"),
      Gauge,
      () => lighthouse(d),
      "soft",
    );
    const upload = button(t("JSON içe aktar", "Import JSON"), Upload, () =>
      input.click(),
    );
    const actions = el("div", "actions");
    for (const device of identity.browserAvailable === false
      ? []
      : ["mobile", "desktop"]) {
      const start = button(
        deviceName(device, en) + t(" ölç", " audit"),
        Gauge,
        () => lighthouse(d, null, device),
        "soft",
      );
      start.disabled = !!controller;
      start.id = "local-" + device;
      actions.append(start);
    }
    p.append(
      el(
        "p",
        "muted",
        identity.browserAvailable === false
          ? t(
              "Yerel tarayıcı bulunamadı. Bir Lighthouse raporu içe aktarabilir veya PageSpeed kullanabilirsin.",
              "No supported local browser found. Import a Lighthouse report or use PageSpeed.",
            )
          : t(
              "Mobil veya masaüstü ölçümünü seç. Sayfa betikleri geçici bir tarayıcı profilinde çalışır.",
              "Choose mobile or desktop. Page scripts run in a temporary browser profile.",
            ),
      ),
      actions,
    );
    measure.disabled = upload.disabled = !!controller;
    if (
      [
        "running",
        "chrome",
        "budget",
        "local",
        "busy",
        "measuring",
        "importing",
        "quota",
        "report",
        "psi",
        "timeout",
      ].includes(notice)
    )
      p.append(el("p", "warning", $("message").textContent));
    p.append(
      el(
        "p",
        "muted",
        t(
          "Yalnızca PageSpeed seçeneği adresi Google’a gönderir. Chrome DevTools JSON raporu da açabilirsin.",
          "Only PageSpeed sends the URL to Google. You can also import Chrome DevTools JSON.",
        ),
      ),
      el("div", "actions", measure, upload, input),
    );
  }
  if (details) p.append(details);
  return p;
}
function timingPanel(f) {
  const p = panel(t("Bağlantı süreleri", "Connection timing"), Timer);
  const total = f.duration.reduce((a, [, n]) => a + (n || 0), 0) || 1;
  const chart = el("div", "chart");
  let elapsed = 0;
  for (const [i, [k, n]] of f.duration.entries()) {
    if (n == null) continue;
    const bar = el("div", "phase", el("i", "bar b" + i));
    bar.setAttribute("aria-hidden", "true");
    bar.firstChild.style.width = (100 * n) / total + "%";
    bar.firstChild.style.marginLeft = (100 * elapsed) / total + "%";
    elapsed += n;
    chart.append(
      el("div", "time", el("span", "", k), bar, el("strong", "", ms(n))),
    );
  }
  if (elapsed > 0)
    p.querySelector("h3").append(el("small", "duration", ms(elapsed)));
  p.append(chart);
  return p;
}
function selectTab(i) {
  const tabs = document.querySelector(".tabs");
  if (!tabs) return;
  tab = i;
  for (const [index, b] of Array.from(tabs.children).entries()) {
    b.classList.toggle("selected", index === tab);
    b.setAttribute("aria-pressed", String(index === tab));
  }
  while (tabs.nextElementSibling) tabs.nextElementSibling.remove();
  drawTab($("view"), current, format(current, en));
  $("tab" + i).focus({ preventScroll: true });
  if (tabs.getBoundingClientRect().top < 0)
    tabs.scrollIntoView({ block: "start" });
}
function draw() {
  const view = $("view");
  view.replaceChildren();
  view.setAttribute("aria-busy", String(!!controller));
  if (controller && notice === "loading") {
    const tiles = Array.from({ length: 4 }, () =>
      el("div", "metric placeholder"),
    );
    const skeleton = el(
      "div",
      "skeleton",
      el(
        "div",
        "vitals",
        el("div", "overall placeholder"),
        el("div", "metrics", ...tiles),
      ),
      el("div", "panel placeholder"),
    );
    skeleton.setAttribute("aria-hidden", "true");
    view.append(skeleton);
    return;
  }
  if (mode === 2) return historyView();
  if (mode === 1) return compareView();
  const d = current;
  if (!d) return;
  const f = format(d, en);
  const heading = title(new URL(d.url).hostname);
  const rerun = button(
    t("Yeniden analiz et", "Run again"),
    RefreshCw,
    () => {
      single = d.initial;
      run([single]);
    },
    "",
    true,
  );
  rerun.disabled = !!controller;
  const id = el(
    "div",
    "identity",
    el("div", "siteicon", icon(Globe, 25)),
    el(
      "div",
      "",
      el(
        "div",
        "line",
        heading,
        !d.id ? el("small", "badge", t("Örnek rapor", "Sample report")) : null,
      ),
      el("div", "stamp", icon(Clock3, 13), f.date),
    ),
  );
  view.append(
    el("div", "head", id, el("div", "actions", rerun, ...exportsFor([d]))),
  );
  if (new URL(d.url).pathname !== "/" || new URL(d.url).search)
    view.append(el("p", "small path", d.url));
  if (d.limited || !d.html || d.status >= 400)
    view.append(
      el(
        "p",
        "warning",
        d.limited
          ? t(
              "Yanıt 1 MiB ile sınırlı. Bulgular eksik olabilir.",
              "Response capped at 1 MiB. Findings may be incomplete.",
            )
          : !d.html
            ? t(
                "HTML okunamadı. SEO ve bağlantılar değerlendirilemedi.",
                "HTML unavailable. SEO and links could not be evaluated.",
              )
            : t(
                "Hata sayfasının yanıtı incelendi.",
                "Results describe an error page.",
              ),
      ),
    );
  const metrics = [
    [
      Activity,
      t("HTTP durumu", "HTTP status"),
      d.status,
      d.status === 200 ? "OK" : "",
      d.status < 400 ? "mint" : "red",
    ],
    [Clock3, t("İlk yanıt (TTFB)", "First byte (TTFB)"), d.ttfb, "ms", "amber"],
    [Network, t("DNS çözümleme", "DNS lookup"), d.dns.ms, "ms", "mint"],
    [
      Layers,
      t("Yanıt boyutu", "Response size"),
      size(d).replace(" KiB", ""),
      "KiB",
      "amber",
    ],
  ];
  view.append(
    el(
      "div",
      "vitals",
      rating(f.analysis),
      el(
        "div",
        "metrics",
        ...metrics.map(([sym, label, val, unit, color], index) =>
          el(
            "div",
            "metric " + color + (String(val).length > 4 ? " wide" : ""),
            el(
              "div",
              "metric-body",
              el("span", "metric-label", icon(sym, 16), label),
              el(
                "strong",
                "",
                counter(val ?? dash, index !== 0),
                el("small", "", unit),
              ),
            ),
            emblem(index, d.status < 400),
          ),
        ),
      ),
    ),
  );
  const tabs = el(
    "div",
    "tabs",
    ...f.names.map((label, i) => {
      const b = button(
        label,
        [
          LayoutGrid,
          Search,
          Globe,
          ShieldCheck,
          Link,
          Gauge,
          TriangleAlert,
          Cpu,
        ][i],
        () => selectTab(i),
        i === tab ? "selected" : "",
      );
      b.id = "tab" + i;
      b.setAttribute("aria-pressed", String(i === tab));
      return b;
    }),
  );
  view.append(tabs);
  drawTab(view, d, f);
}
function drawTab(view, d, f) {
  if (tab === 6) view.append(issueCenter(f));
  if (tab === 7)
    view.append(
      panel(
        f.names[7],
        Cpu,
        el(
          "p",
          "muted",
          t(
            "Beyanlar üstbilgi veya meta etiketinden, tahminler dolaylı işaretlerden gelir. İkisi de bağımsız olarak doğrulanmamıştır.",
            "Declarations come from headers or metadata. Estimates use indirect signals. Neither is independently verified.",
          ),
        ),
        f.technologies.length
          ? rows(f.technologies)
          : el(
              "p",
              "muted",
              t(
                "Bu kayıtta teknoloji işareti yok.",
                "No technology signals in this report.",
              ),
            ),
      ),
    );
  if (tab === 0)
    view.append(
      el("div", "grid", overview(f), lighthousePanel(d, f), timingPanel(f)),
      panel(t("Yanıt ayrıntıları", "Response details"), Server, rows(f.info)),
    );
  if (tab === 2) view.append(panel(f.names[2], Network, rows(f.network)));
  if (tab === 4) view.append(panel(f.names[4], Link, rows(f.linkRows)));
  if (tab === 5) view.append(lighthousePanel(d, f));
  if (tab === 1 || tab === 3) {
    const checks = tab === 1 ? f.seo : f.security;
    const p = panel(
      f.names[tab] + " · " + passed(checks),
      tab === 1 ? Search : ShieldCheck,
    );
    for (const x of checks)
      p.append(
        el(
          "div",
          "check",
          el(
            "span",
            x.pass ? "mint" : "amber",
            icon(x.pass ? Check : TriangleAlert),
          ),
          el(
            "div",
            "",
            el("strong", "", x.name),
            el("p", "muted", x.detail || dash),
            x.pass ? null : el("p", "", x.advice),
          ),
          el("small", x.pass ? "mint" : "amber", x.pass ? f.pass : f.review),
        ),
      );
    view.append(p);
  }
  view.append(el("p", "small", f.note));
}
render();
