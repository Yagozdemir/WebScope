import { assess, deviceName, labs } from "./assessment.js";
export const dash = "—";
const english = {
  title: ["Page title", "Write a descriptive, page-specific title."],
  description: ["Meta description", "Summarize this page for search results."],
  canonical: ["Canonical", "Specify the preferred page address."],
  viewport: ["Mobile viewport", "Set the viewport width to device-width."],
  h1: ["Main heading", "Use a single descriptive main heading."],
  lang: ["Page language", "Set the HTML lang attribute."],
  alt: [
    "Images missing alt",
    "Describe meaningful images. Use empty alt for decorative images.",
  ],
  robots: [
    "Indexing restrictions",
    "Verify that the indexing restriction is intentional.",
  ],
  og: ["Open Graph", "Add og:title for social previews."],
  https: ["HTTPS", "Use HTTPS."],
  csp: [null, "Define a content policy to restrict scripts."],
  hsts: [null, "Set a positive max-age over HTTPS."],
  sniff: [null, "Use nosniff."],
  frame: ["Frame protection", "Restrict embedding with frame-ancestors."],
  referrer: [null, "Limit the information shared in referrers."],
  permissions: [null, "Restrict unused browser permissions."],
};
export const passed = (items) =>
  items.length
    ? items.filter((x) => x.pass).length + " / " + items.length
    : dash;
export const size = (d) =>
  (d.limited ? "≥ " : "") + (d.bytes / 1024).toFixed(2) + " KiB";
export const ms = (x) => (x == null ? dash : x + " ms");
export const categories = [
  "performance",
  "accessibility",
  "best-practices",
  "seo",
];
export function format(d, en) {
  const t = (tr, eng) => (en ? eng : tr);
  const date = (x) =>
    new Date(x).toLocaleString(en ? "en-GB" : "tr-TR", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  const c = d.cert,
    l = d.lighthouse,
    links = d.links;
  const translate = (arr) =>
    arr.map((x) => {
      const [name, advice] = english[x.id] || [];
      return {
        ...x,
        name: en && name ? name : x.name,
        advice: en ? advice : x.advice,
      };
    });
  const seo = translate(d.seo),
    security = translate(d.security);
  const analysis = assess(d, seo, security, en);
  const kinds = {
    server: t("Sunucu", "Server"),
    runtime: t("Çalışma ortamı", "Runtime"),
    edge: "CDN",
    cms: "CMS",
    framework: t("Çatı", "Framework"),
    generator: t("İçerik üreticisi", "Generator"),
    library: t("Kütüphane", "Library"),
  };
  const technologies = (d.technologies || []).map((x) => [
    x.name,
    (kinds[x.kind] || x.kind) +
      " · " +
      (x.estimated ? t("Tahmin", "Estimate") : t("Beyan", "Declared")) +
      " · " +
      x.evidence,
  ]);
  const labRows = labs(d).map((run) => [
    deviceName(run.device, en),
    [
      [
        t("Kaynak", "Source"),
        run.source + " · v" + run.version + " · " + date(run.date),
      ],
      ...categories.map((k, i) => [
        [
          t("Performans", "Performance"),
          t("Erişilebilirlik", "Accessibility"),
          t("En iyi uygulamalar", "Best practices"),
          "SEO",
        ][i],
        run.scores[k] ?? dash,
      ]),
      ...["LCP", "CLS", "FCP", "Speed Index", "TBT"].map((k) => [
        k,
        k === "CLS" ? (run.metrics[k] ?? dash) : ms(run.metrics[k]),
      ]),
    ],
  ]);
  const duration = [
    ["DNS", d.dns.ms],
    ["TCP", d.timings.tcp],
    ["TLS", d.timings.tls],
    [
      t("Sunucu yanıtı", "Response wait"),
      Math.max(0, d.ttfb - (d.timings.tcp || 0) - (d.timings.tls || 0)),
    ],
    [t("İndirme", "Download"), d.timings.download],
  ];
  const network = [
    [t("İlk adres", "Requested URL"), d.initial],
    ["IPv4", d.dns.addresses.join(", ")],
    ["TTL", d.dns.ttl == null ? dash : d.dns.ttl + " s"],
    ...Object.entries(d.dns.records).map(([k, v]) => [
      k,
      v === null ? t("Sorgu başarısız", "Lookup failed") : v.join(", ") || dash,
    ]),
    [
      t("SSL sertifikası", "SSL certificate"),
      c?.authorized ? t("Doğrulandı", "Verified") : dash,
    ],
    [t("Sertifika sahibi", "Subject"), c?.subject],
    [t("Sağlayıcı", "Issuer"), c?.issuer],
    ["TLS", c?.protocol],
    [t("Şifre takımı", "Cipher suite"), c?.cipher],
    [t("Başlangıç", "Valid from"), c && date(c.validFrom)],
    [
      t("Bitiş", "Valid until"),
      c && date(c.validTo) + " · " + c.daysLeft + t(" gün", " days"),
    ],
    [
      t("Yönlendirmeler", "Redirects"),
      d.redirects.map((x) => x.status + " → " + x.to).join(" | ") || dash,
    ],
  ];
  const info = [
    ["HTTP", d.status],
    ["TTFB", ms(d.ttfb)],
    [t("Yanıt boyutu", "Body size"), size(d)],
    [t("İçerik türü", "Content type"), d.contentType],
    ["Cache-Control", d.cache],
    ["Content-Encoding", d.encoding],
    [t("Harici betikler", "External scripts"), d.html?.scripts],
    [t("Stil dosyaları", "Stylesheets"), d.html?.styles],
    [t("Görseller", "Images"), d.html?.images],
    [t("Yönlendirme sayısı", "Redirect count"), d.redirects.length],
    [t("Toplam analiz", "Total analysis"), ms(d.totalMs)],
  ];
  const scores = [
    t("Performans", "Performance"),
    t("Erişilebilirlik", "Accessibility"),
    t("En iyi uygulamalar", "Best practices"),
    "SEO",
  ].map((name, i) => [name, l?.scores[categories[i]]]);
  const lighthouse = l
    ? [
        [
          t("Kaynak", "Source"),
          l.source +
            " · v" +
            l.version +
            " · " +
            (l.device === "mobile"
              ? t("Mobil", "Mobile")
              : l.device === "desktop"
                ? t("Masaüstü", "Desktop")
                : dash),
        ],
        [t("Ölçüm", "Measured"), date(l.date)],
        ...scores,
        ...Object.entries(l.metrics).map(([k, v]) => [
          k,
          k === "CLS" ? v : ms(v),
        ]),
      ]
    : [];
  const states = {
    unknown: t("Belirsiz", "Unknown"),
    broken: t("Bozuk", "Broken"),
    ok: t("Çalışıyor", "Working"),
  };
  const linkRows = [
    [
      t("Kontrol edilen / bulunan", "Checked / found"),
      links.items.length + " / " + links.found,
    ],
    [
      t("Derinlik / sınır", "Depth / limit"),
      (links.depth ?? 1) + " / " + (links.limit ?? 8),
    ],
    [t("HTTP istekleri", "HTTP requests"), links.requests ?? dash],
    [states.broken, links.broken],
    [states.unknown, links.unknown],
    ...links.items.map((x) => [
      x.url,
      states[x.state] +
        " · " +
        (x.status ?? dash) +
        (x.level ? " · " + t("Seviye ", "Level ") + x.level : "") +
        (x.level > 1 ? " · " + t("Kaynak ", "From ") + x.from : ""),
    ]),
  ];
  const names = [
    t("Genel bakış", "Overview"),
    "SEO",
    "DNS & SSL",
    t("Güvenlik", "Security"),
    t("Bağlantılar", "Links"),
    "Lighthouse",
    t("Sorunlar", "Issues"),
    t("Teknoloji", "Technology"),
  ];
  const review = t("İncele", "Review"),
    pass = t("Başarılı", "Passed");
  const summarize = (arr) =>
    arr.map((x) => [
      x.name,
      (x.pass ? pass : review) +
        " · " +
        (x.detail || dash) +
        (x.pass ? "" : " · " + x.advice),
    ]);
  const note =
    t(
      "Kaynak HTML ve aynı kaynaktaki bağlantılar incelenir. Başlık kontrolleri bilgilendirme amaçlıdır.",
      "Checks use source HTML and same-origin links. Header checks are informational.",
    ) +
    (links.partial
      ? t(
          " Tarama kısmi, tüm hedefler incelenemedi.",
          " Partial crawl. Some targets were not checked.",
        )
      : "") +
    (analysis.score == null
      ? t(
          " Genel puan için eksiksiz bir 2xx HTML yanıtı gerekir.",
          " A complete 2xx HTML response is required for an overall score.",
        )
      : "");
  const pages = [
    [names[0], [...info, ...duration.map(([k, v]) => [k, ms(v)])]],
    [names[2], network],
    [names[1], summarize(seo)],
    [names[3], summarize(security)],
    [names[4], linkRows],
    [names[7], technologies],
    ...labRows.map(([key, rows]) => ["Lighthouse · " + key, rows]),
  ];
  return {
    date: date(d.checkedAt),
    analysis,
    technologies,
    labRows,
    en,
    seo,
    security,
    duration,
    network,
    info,
    lighthouse,
    scores,
    linkRows,
    names,
    review,
    pass,
    note,
    pages,
  };
}
