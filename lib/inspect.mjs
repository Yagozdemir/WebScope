import { Parser } from "htmlparser2";
import { normalize } from "./network.mjs";

const clean = (x) => x?.slice(0, 512).replace(/\s+/g, " ").trim() || "";
export function inspectHTML(body) {
  const html = {
    title: "",
    diagnostics: {
      titles: 0,
      descriptions: 0,
      canonicals: 0,
      httpAssets: 0,
      httpForms: 0,
      unsized: 0,
    },
    description: "",
    canonical: null,
    viewport: null,
    lang: null,
    h1: 0,
    images: 0,
    missingAlt: 0,
    robots: "",
    og: "",
    base: null,
    anchors: [],
    scripts: 0,
    resources: [],
    generator: null,
    styles: 0,
  };
  let title = false,
    seen = false,
    depth = 0;
  const parser = new Parser({
    onopentag(tag, a) {
      if (++depth > 512) throw new RangeError("HTML nesting");
      const rel = a.rel?.toLowerCase().split(/\s+/) || [];
      if (
        ["script", "link", "img"].includes(tag) &&
        html.resources.length < 120
      )
        html.resources.push((a.src || a.href || "").slice(0, 512));
      const stats = html.diagnostics;
      if (tag === "title") stats.titles++;
      if (tag === "link" && rel.includes("canonical")) stats.canonicals++;
      if (tag === "form" && /^http:\/\//i.test(a.action?.trim()))
        stats.httpForms++;
      if (tag === "img" && (!a.width?.trim() || !a.height?.trim()))
        stats.unsized++;
      const asset =
        tag === "link" && rel.includes("stylesheet")
          ? a.href
          : ["img", "script", "iframe", "audio", "video", "source"].includes(
                tag,
              )
            ? a.src
            : null;
      if (/^http:\/\//i.test(asset?.trim())) stats.httpAssets++;
      if (tag === "html") html.lang = clean(a.lang);
      if (tag === "title" && !seen) {
        title = true;
        seen = true;
      }
      if (tag === "base" && a.href) html.base ??= a.href.slice(0, 2048);
      if (tag === "meta") {
        const key = a.name?.toLowerCase();
        if (key === "description") stats.descriptions++;
        if (key === "generator")
          html.generator = clean(a.content)
            .split(/\s+\d|\//)[0]
            .slice(0, 60);
        if (["description", "viewport", "robots"].includes(key))
          html[key] = clean(a.content);
        if (a.property?.toLowerCase() === "og:title")
          html.og = clean(a.content);
      }
      if (tag === "link" && rel.includes("canonical"))
        html.canonical = clean(a.href);
      if (tag === "link" && rel.includes("stylesheet")) html.styles++;
      if (tag === "script" && a.src) html.scripts++;
      if (tag === "h1") html.h1++;
      if (tag === "img") {
        html.images++;
        if (!Object.hasOwn(a, "alt")) html.missingAlt++;
      }
      if (
        tag === "a" &&
        a.href &&
        a.href.length <= 2048 &&
        html.anchors.length < 300 &&
        !rel.includes("nofollow")
      )
        html.anchors.push(a.href.trim());
    },
    ontext(text) {
      if (title && html.title.length < 512) html.title += text.slice(0, 512);
    },
    onclosetag(tag) {
      depth--;
      if (tag === "title") title = false;
    },
  });
  parser.end(body);
  html.title = clean(html.title);
  return html;
}
export function candidates(html, url) {
  const set = new Set();
  let base = url;
  if (html.base) {
    try {
      base = new URL(html.base, url);
    } catch {
      return [];
    }
  }
  for (const ref of html.anchors) {
    if (!ref || ref.startsWith("#")) continue;
    try {
      const item = normalize(new URL(ref, base).href);
      if (item.origin === url.origin && item.href !== url.href)
        set.add(item.href);
    } catch {
      /* Not a supported web URL. */
    }
  }
  return [...set];
}
function check(id, name, pass, detail, advice) {
  return {
    id,
    name,
    pass: !!pass,
    detail: clean(String(detail || "")),
    advice,
  };
}
export function checks(url, h, html) {
  const secure = url.protocol === "https:",
    csp = h["content-security-policy"],
    sts = h["strict-transport-security"],
    xfo = h["x-frame-options"],
    ref = h["referrer-policy"];
  const frameSources = csp
    ?.match(/(?:^|;)\s*frame-ancestors\s+([^;]*)/i)?.[1]
    ?.trim()
    .split(/\s+/);
  const security = [
    check("https", "HTTPS", secure, url.protocol, "HTTPS kullan."),
    check(
      "csp",
      "Content-Security-Policy",
      /(?:^|;)\s*(default-src|script-src)\s+[^;\s]/i.test(csp),
      csp,
      "Komut dosyalarını sınırlandıran bir içerik politikası tanımla.",
    ),
    check(
      "hsts",
      "Strict-Transport-Security",
      secure &&
        Number(sts?.match(/(?:^|;)\s*max-age\s*=\s*(\d+)\s*(?:;|$)/i)?.[1]) > 0,
      sts,
      "HTTPS üzerinde pozitif bir max-age belirle.",
    ),
    check(
      "sniff",
      "X-Content-Type-Options",
      h["x-content-type-options"]?.toLowerCase() === "nosniff",
      h["x-content-type-options"],
      "nosniff değerini kullan.",
    ),
    check(
      "frame",
      "Çerçeve koruması",
      frameSources
        ? frameSources.length > 0 &&
            frameSources.every((source) => !!source && source !== "*")
        : /^(DENY|SAMEORIGIN)$/i.test(xfo),
      csp?.match(/(?:^|;)\s*(frame-ancestors[^;]*)/i)?.[1] || xfo,
      "frame-ancestors ile sayfanı gömebilecek kaynakları sınırla.",
    ),
    check(
      "referrer",
      "Referrer-Policy",
      /^(no-referrer|same-origin|strict-origin(-when-cross-origin)?)$/i.test(
        ref,
      ),
      ref,
      "Yönlendiren adresin paylaşımını sınırla.",
    ),
    check(
      "permissions",
      "Permissions-Policy",
      !!h["permissions-policy"],
      h["permissions-policy"],
      "Kullanılmayan tarayıcı izinlerini sınırla.",
    ),
  ];
  if (!html) return { security, seo: [] };
  let canonical = false;
  try {
    canonical =
      ["https:", "http:"].includes(
        new URL(html.canonical || "", new URL(html.base || url, url)).protocol,
      ) && !!html.canonical;
  } catch {}
  const robots = [html.robots, h["x-robots-tag"]].filter(Boolean).join(", ");
  const seo = [
    check(
      "title",
      "Sayfa başlığı",
      html.title,
      html.title,
      "Sayfaya özgü açıklayıcı bir başlık yaz.",
    ),
    check(
      "description",
      "Meta açıklama",
      html.description,
      html.description,
      "Arama sonuçları için sayfayı kısaca özetle.",
    ),
    check(
      "canonical",
      "Canonical",
      canonical,
      html.canonical,
      "Tercih edilen sayfa adresini belirt.",
    ),
    check(
      "viewport",
      "Mobil görünüm",
      /width\s*=\s*device-width/i.test(html.viewport),
      html.viewport,
      "Viewport genişliğini cihaz genişliğine ayarla.",
    ),
    check(
      "h1",
      "Ana başlık",
      html.h1 === 1,
      html.h1 + " H1",
      "Tek ve açıklayıcı bir ana başlık kullan.",
    ),
    check(
      "lang",
      "Sayfa dili",
      html.lang,
      html.lang,
      "HTML lang niteliğini tanımla.",
    ),
    check(
      "alt",
      "Alt metni eksik görseller",
      html.missingAlt === 0,
      html.missingAlt + " / " + html.images,
      "Anlamlı görsellere açıklama, dekoratif görsellere boş alt ekle.",
    ),
    check(
      "robots",
      "Dizinleme kısıtı",
      !/\b(noindex|none)\b/i.test(robots),
      robots || "—",
      "Dizinleme kısıtının amacına uygun olduğunu doğrula.",
    ),
    check(
      "og",
      "Open Graph",
      html.og,
      html.og,
      "Sosyal medya paylaşımları için og:title ekle.",
    ),
  ];
  return { security, seo };
}
