// Severity describes the impact of a finding. It is independent of category weights.
const rules = {
  title: [
    1,
    "<title> boş veya eksik.",
    "The title element is empty or missing.",
    "Sekme ve arama sonuçlarında sayfayı ayırt etmek zorlaşır.",
    "The page is harder to identify in tabs and search results.",
  ],
  description: [
    2,
    "description meta etiketi açıklama içermiyor.",
    "No description meta content was found.",
    "Arama motoru önizleme metnini kendisi seçebilir.",
    "Search engines may choose their own snippet.",
  ],
  canonical: [
    2,
    "Geçerli bir HTTP(S) canonical URL yok.",
    "There is no valid HTTP(S) canonical URL.",
    "Benzer sayfalar arasında tercih belirsiz kalabilir.",
    "Duplicate pages may compete for indexing.",
  ],
  viewport: [
    1,
    "Viewport içinde width=device-width bulunamadı.",
    "Viewport lacks width=device-width.",
    "Mobilde sayfa küçültülerek gösterilebilir.",
    "Mobile browsers may shrink the page.",
  ],
  h1: [
    1,
    "Kaynakta tam bir adet H1 bekleniyor.",
    "This check expects exactly one H1 in the source.",
    "Ana konunun başlık yapısından anlaşılması zorlaşabilir.",
    "The heading hierarchy may obscure the main topic.",
  ],
  lang: [
    1,
    "html öğesinin lang değeri yok.",
    "The html element lacks a language.",
    "Ekran okuyucu yanlış telaffuz kullanabilir.",
    "Screen readers may choose incorrect pronunciation.",
  ],
  alt: [
    1,
    "Bazı img öğelerinde alt niteliği yok.",
    "Some images have no alt attribute.",
    "İçerik ekran okuyucularla anlaşılamayabilir.",
    "Meaning may be lost to screen reader users.",
  ],
  robots: [
    1,
    "Robots meta veya HTTP başlığında noindex ya da none var.",
    "Robots metadata or a header contains noindex or none.",
    "Arama motorları bu sayfayı dizine eklemeyebilir.",
    "Search engines may omit this page.",
  ],
  og: [
    2,
    "og:title değeri bulunamadı.",
    "No og:title value was found.",
    "Paylaşım başlığı beklenenden farklı olabilir.",
    "Social previews may use an unintended title.",
  ],
  https: [
    0,
    "Son yanıt şifrelenmemiş HTTP üzerinden geldi.",
    "The final response used plain HTTP.",
    "Aktarım sırasında içerik değiştirilebilir.",
    "Content may be altered in transit.",
  ],
  csp: [
    1,
    "Etkin CSP içinde script-src veya default-src görülmedi.",
    "The enforced CSP lacks script-src or default-src.",
    "Betik kaynaklarını tarayıcı düzeyinde sınırlamak zorlaşır.",
    "The browser has fewer restrictions on script sources.",
  ],
  hsts: [
    1,
    "HTTPS üzerinde pozitif HSTS max-age saptanmadı.",
    "No positive HSTS max-age was found over HTTPS.",
    "Sonraki bağlantılarda şifreli taşıma zorunlu olmayabilir.",
    "Subsequent connections may allow HTTP.",
  ],
  sniff: [
    2,
    "X-Content-Type-Options değeri nosniff değil.",
    "X-Content-Type-Options is missing or not nosniff.",
    "Tarayıcı dosya türünü yanlış yorumlayabilir.",
    "Browsers may misinterpret resource types.",
  ],
  frame: [
    1,
    "Kısıtlayıcı frame-ancestors veya X-Frame-Options görülmedi.",
    "No restrictive frame-ancestors or X-Frame-Options was detected.",
    "Başka sayfalarda beklenmedik gömme mümkün olabilir.",
    "Other pages may embed the content unexpectedly.",
  ],
  referrer: [
    2,
    "Denetimin önerdiği sınırlı referrer politikası yok.",
    "The preferred restrictive referrer policy is absent.",
    "Gidilen adrese gereksiz URL bilgisi iletilebilir.",
    "Navigation may send excessive URL details.",
  ],
  permissions: [
    2,
    "Permissions-Policy başlığı görülmedi.",
    "The Permissions-Policy header is absent.",
    "Gereksiz tarayıcı özellikleri varsayılan izinlere bağlı kalır.",
    "Unused browser features retain default permissions.",
  ],
  http: [
    0,
    "Son HTTP durumu 2xx aralığı dışında.",
    "The final HTTP status is outside 2xx.",
    "İstenen içerik yerine hata veya yönlendirme dönmüş olabilir.",
    "Visitors may receive an error or redirect instead of content.",
  ],
  expiry: [
    0,
    "Sertifikanın kalan süresi 14 günden az.",
    "The certificate expires in fewer than 14 days.",
    "Süre dolarsa doğrulanmış bağlantı kurulamaz.",
    "Expiry will prevent verified connections.",
  ],
  ttfb: [
    1,
    "Son istekte ilk yanıt 800 ms hedefini aştı.",
    "Response headers took longer than the 800 ms target.",
    "İlk içeriğin gösterimi gecikebilir.",
    "Initial rendering may be delayed.",
  ],
  broken: [
    1,
    "GET isteği 404 veya 410 döndürdü.",
    "GET returned 404 or 410.",
    "Ziyaretçi hedef içeriğe ulaşamaz.",
    "Visitors cannot reach the destination.",
  ],
  LCP: [
    1,
    "En büyük içerik 2,5 saniyeden geç göründü.",
    "The largest element appeared after 2.5 seconds.",
    "Ana içeriğin yüklenmesi yavaş algılanabilir.",
    "The main content can feel slow.",
  ],
  CLS: [
    1,
    "Düzen kayması 0,1 hedefini geçti.",
    "Layout shift exceeded 0.1.",
    "Hareket eden öğeler yanlış tıklamalara yol açabilir.",
    "Moving elements can cause mistaken clicks.",
  ],
  FCP: [
    2,
    "İlk içerik 1,8 saniyeden sonra göründü.",
    "First content appeared after 1.8 seconds.",
    "Kullanıcı daha uzun süre boş ekran görebilir.",
    "Visitors may see a blank screen for longer.",
  ],
  TBT: [
    1,
    "Ana iş parçacığı 200 ms üzerinde engellendi.",
    "Total blocking time exceeded 200 ms.",
    "Girişlerin işlenmesi gecikebilir.",
    "Input processing may be delayed.",
  ],
  "Speed Index": [
    2,
    "Görsel yükleme endeksi 3,4 s hedefinin üzerinde.",
    "Speed Index exceeded the 3.4 s target.",
    "Görünen alan yavaş dolabilir.",
    "The viewport may fill in slowly.",
  ],
};
export const levels = (en) =>
  en ? ["Critical", "Medium", "Low"] : ["Kritik", "Orta", "Düşük"];
export const deviceName = (k, en) =>
  k === "mobile"
    ? en
      ? "Mobile"
      : "Mobil"
    : k === "desktop"
      ? en
        ? "Desktop"
        : "Masaüstü"
      : "—";
export function labs(d) {
  const data = { ...d.labs };
  if (d.lighthouse) data[d.lighthouse.device] = d.lighthouse;
  return Object.values(data).filter(Boolean);
}
export function assess(d, seo, security, en = false) {
  const t = (a, b) => (en ? b : a);
  const issues = [],
    groups = [];
  function finding(id, name, evidence, fix) {
    const [level, tr, eng, impact, effect] = rules[id];
    issues.push({
      id,
      level,
      severity: levels(en)[level],
      name,
      evidence: evidence || t("Bulunamadı", "Missing"),
      technical: t(tr, eng),
      impact: t(impact, effect),
      fix,
    });
  }
  function group(name, weight, points, total) {
    groups.push({
      name,
      weight,
      points,
      total,
      score: total ? Math.round((points / total) * 100) : null,
    });
  }
  const ok = d.status >= 200 && d.status < 300;
  const valid = !!d.html && !d.limited && ok;
  const pageChecks = valid ? seo : [];
  const fixes = {
    referrer: t(
      "Referrer-Policy için strict-origin-when-cross-origin değerini değerlendir.",
      "Consider strict-origin-when-cross-origin for Referrer-Policy.",
    ),
    frame: t(
      "Gömme gerekmiyorsa CSP içinde frame-ancestors 'none' kullan.",
      "If embedding is unnecessary, set CSP frame-ancestors to 'none'.",
    ),
    permissions: t(
      "Kamera gerekmiyorsa Permissions-Policy ile camera=() tanımla.",
      "If the camera is unused, configure camera=() in Permissions-Policy.",
    ),
    csp: t(
      "Önce Report-Only modunda script-src kaynaklarını test et, sonra CSP’yi uygula.",
      "Test the script-src allowlist in Report-Only mode before enforcing CSP.",
    ),
    hsts: t(
      "HTTPS kapsamını doğrulayıp Strict-Transport-Security için pozitif max-age ayarla.",
      "Verify HTTPS coverage and set a positive max-age on Strict-Transport-Security.",
    ),
    https: t(
      "Geçerli bir TLS sertifikası kur ve HTTP adresini HTTPS adresine yönlendir.",
      "Install a valid TLS certificate and redirect HTTP to HTTPS.",
    ),
    lang: t(
      'html öğesine sayfanın dilini yaz, örneğin lang="tr".',
      'Set the document language on the html element, for example lang="en".',
    ),
  };
  for (const x of [...pageChecks, ...security])
    if (!x.pass) finding(x.id, x.name, x.detail, fixes[x.id] || x.advice);
  group("SEO", 30, pageChecks.filter((x) => x.pass).length, pageChecks.length);
  group(
    t("Güvenlik", "Security"),
    30,
    security.filter((x) => x.pass).length,
    security.length,
  );
  const certificate = Number.isFinite(d.cert?.daysLeft);
  const renewed = certificate && d.cert.daysLeft >= 14;
  group(
    "HTTP / TLS",
    10,
    Number(ok) + Number(renewed),
    1 + Number(certificate),
  );
  if (!ok)
    finding(
      "http",
      "HTTP",
      String(d.status),
      t(
        "Sunucu günlüklerini ve son yönlendirme adresini kontrol et.",
        "Check server logs and the last redirect destination.",
      ),
    );
  if (certificate && !renewed)
    finding(
      "expiry",
      t("Sertifika süresi", "Certificate expiry"),
      d.cert.validTo,
      t(
        "Otomatik yenilemeyi kontrol et ve yeni sertifikayı doğrula.",
        "Check automatic renewal and verify the new certificate.",
      ),
    );
  group("TTFB", 10, Number(d.ttfb <= 800), Number(Number.isFinite(d.ttfb)));
  if (d.ttfb > 800)
    finding(
      "ttfb",
      "TTFB",
      d.ttfb + " ms",
      t(
        "TCP ve TLS sürelerini ayır, ardından sunucu sorgularını ve önbelleği incele.",
        "Separate TCP and TLS costs, then inspect server queries and caching.",
      ),
    );
  const known = d.links.items.filter(
    (x) => x.state === "ok" || x.state === "broken",
  );
  group(
    t("Bağlantılar", "Links"),
    10,
    known.filter((x) => x.state === "ok").length,
    known.length,
  );
  for (const x of known)
    if (x.state === "broken")
      finding(
        "broken",
        t("Bozuk bağlantı", "Broken link"),
        (x.from || d.url) + " → " + x.url + " · HTTP " + x.status,
        t(
          "Kaynak sayfadaki href değerini çalışan hedefle değiştir.",
          "Update the source href to a working destination.",
        ),
      );
  // Additional source observations do not change the score or punish a page
  // twice. Older reports without these counters remain valid.
  function technical(id, level, name, evidence, technical, impact, fix) {
    issues.push({
      id,
      level,
      severity: levels(en)[level],
      name,
      evidence: String(evidence),
      technical,
      impact,
      fix,
    });
  }
  const diag = valid && d.html.diagnostics;
  if (diag) {
    for (const [field, label] of [
      ["titles", "<title>"],
      ["descriptions", "meta description"],
      ["canonicals", "canonical"],
    ]) {
      if (diag[field] > 1)
        technical(
          "duplicate-" + field,
          1,
          t("Yinelenen etiket", "Duplicate tag") + " · " + label,
          label + " × " + diag[field],
          t(
            "Aynı amaçla birden fazla etiket tanımlanmış.",
            "More than one tag serves the same purpose.",
          ),
          t(
            "Arama motorları çelişen sinyaller alabilir.",
            "Search engines may receive conflicting signals.",
          ),
          t(
            "Şablon ile SEO eklentisini kontrol et ve tek bir değer bırak.",
            "Check the template and SEO plugin, then keep one authoritative value.",
          ),
        );
    }
    if (d.url?.startsWith("https:") && diag.httpAssets)
      technical(
        "mixed-content",
        1,
        t("HTTP ile çağrılan kaynaklar", "HTTP resource references"),
        diag.httpAssets + " × http://",
        t(
          "HTTPS belgesinde HTTP kaynak adresleri var.",
          "The HTTPS document references resources over HTTP.",
        ),
        t(
          "Tarayıcı bu istekleri yükseltebilir veya engelleyebilir.",
          "Browsers may upgrade or block these requests.",
        ),
        t(
          "Kaynakları HTTPS üzerinden sun ve adresleri güncelle.",
          "Serve the resources over HTTPS and update the references.",
        ),
      );
    if (diag.httpForms)
      technical(
        "form-transport",
        0,
        t("Şifresiz form hedefi", "Insecure form target"),
        diag.httpForms + " × action=http://",
        t(
          "Form hedefi açıkça HTTP olarak yazılmış.",
          "A form explicitly targets an HTTP address.",
        ),
        t(
          "Gönderilen verilerin gizliliği risk altında olabilir.",
          "Submitted data may be exposed.",
        ),
        t(
          "Formun action adresini geçerli bir HTTPS uç noktasına yönelt.",
          "Use an HTTPS endpoint for the form action.",
        ),
      );
    if (diag.unsized)
      technical(
        "dimensions",
        2,
        t("Boyutu belirtilmeyen görseller", "Images without dimensions"),
        diag.unsized + " / " + d.html.images,
        t(
          "Bazı img etiketlerinde width veya height eksik.",
          "Some images lack width or height attributes.",
        ),
        t(
          "CSS alan ayırmıyorsa yükleme sırasında içerik kayabilir.",
          "Content may shift if CSS does not reserve space.",
        ),
        t(
          "Doğal boyutları ekle veya CSS aspect-ratio ile yer ayır.",
          "Add intrinsic dimensions or reserve space with CSS aspect-ratio.",
        ),
      );
  }
  if (d.redirects?.length > 1)
    technical(
      "redirect-chain",
      2,
      t("Yönlendirme zinciri", "Redirect chain"),
      d.redirects.map((x) => x.status).join(" → ") + " → " + d.status,
      t(
        "Son sayfaya birden fazla yönlendirmeyle ulaşıldı.",
        "The page required multiple redirects.",
      ),
      t(
        "Her ek istek açılış süresini uzatabilir.",
        "Each additional request may delay navigation.",
      ),
      t(
        "Mümkünse ilk adresi doğrudan son adrese yönlendir.",
        "Redirect the first URL directly to the final one where possible.",
      ),
    );
  for (const x of d.links.items)
    if (x.status >= 500 && x.status < 600)
      technical(
        "link-server",
        1,
        t("Bağlantıda sunucu hatası", "Link server error"),
        x.url + " · HTTP " + x.status,
        t(
          "Bağlantı denemesinde sunucu 5xx döndürdü.",
          "The link check returned a 5xx response.",
        ),
        t(
          "Hedef geçici olarak kullanılamayabilir.",
          "The destination may be temporarily unavailable.",
        ),
        t(
          "Adresi tarayıcıda tekrar kontrol et ve sunucu kayıtlarını incele.",
          "Recheck the URL in a browser and review server logs.",
        ),
      );
  const runs = labs(d),
    values = runs.map((x) => x.scores.performance).filter(Number.isFinite);
  group(
    t("Lighthouse performansı", "Lighthouse performance"),
    10,
    values.reduce((a, b) => a + b, 0),
    values.length * 100,
  );
  const goals = [
    [
      "LCP",
      2500,
      t(
        "Ana görseli sıkıştır ve geç yüklemeyi kaldır.",
        "Compress the hero image and remove its lazy loading.",
      ),
    ],
    [
      "CLS",
      0.1,
      t(
        "Görsel ve gömülü içerikler için boyutları önceden ayır.",
        "Reserve dimensions for images and embeds.",
      ),
    ],
    [
      "FCP",
      1800,
      t(
        "İlk görünüm için gerekli CSS’i önceliklendir.",
        "Prioritize critical styles for the first viewport.",
      ),
    ],
    [
      "TBT",
      200,
      t(
        "Uzun JavaScript görevlerini böl ve gereksiz modülleri ertele.",
        "Split long JavaScript tasks and defer noncritical modules.",
      ),
    ],
    [
      "Speed Index",
      3400,
      t(
        "İlk ekrandaki kaynakları önceliklendir ve alttaki görselleri ertele.",
        "Prioritize above-the-fold resources and defer offscreen images.",
      ),
    ],
  ];
  for (const run of runs)
    for (const [key, goal, fix] of goals) {
      const value = run.metrics[key];
      if (value > goal)
        finding(
          key,
          key + " · " + deviceName(run.device, en),
          String(value) + (key === "CLS" ? "" : " ms"),
          fix,
        );
    }
  issues.sort((a, b) => a.level - b.level);
  const available = groups.filter((g) => g.total > 0),
    weight = available.reduce((sum, g) => sum + g.weight, 0);
  const score =
    valid && weight
      ? Math.round(
          (available.reduce(
            (sum, g) => sum + (g.weight * g.points) / g.total,
            0,
          ) *
            100) /
            weight,
        )
      : null;
  const formula = t(
    "Her kategoride kazanılan puan, olası puana bölünür. Bu oranların ağırlıklı ortalaması 100 ile çarpılır ve yuvarlanır. Eksik kategoriler ve belirsiz bağlantılar hariçtir.",
    "Divide earned points by possible points in each category. Multiply the weighted mean by 100 and round once. Missing categories and uncertain links are excluded.",
  );
  const criteria = t(
    "SEO ve güvenlikte her kontrol 1 puan. HTTP 2xx ve varsa en az 14 günlük sertifika 1’er puan. TTFB hedefi 800 ms veya altı. Her çalışan bağlantı 1 puan. Lighthouse için cihaz başına son performans puanı kullanılır.",
    "Each SEO and header check earns 1 point. HTTP 2xx and a certificate with at least 14 days left each earn 1 when applicable. TTFB target is 800 ms or less. Each working link earns 1. Lighthouse uses the latest performance score per device.",
  );
  return { score, weight, groups, issues, formula, criteria };
}
