# WebScope

[![Live Demo](https://img.shields.io/badge/Live_Demo-WebScope-00E89D?style=for-the-badge&logo=render&logoColor=white)](https://webscope-sw1u.onrender.com)

[![Checks](https://github.com/Yagozdemir/WebScope/actions/workflows/checks.yml/badge.svg)](https://github.com/Yagozdemir/WebScope/actions)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-00E89D?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-All%20rights%20reserved-FFB547)](LICENSE)

Website diagnostics for developers. Inspect a URL, follow the network timings, check the page source, run Lighthouse locally and compare two reports. Keep up to 20 reports locally as a guest or in a personal account. Built with Node.js, SQLite, ES modules and a Turkish / English dashboard.

![WebScope website intelligence platform](docs/assets/banner.png)

[Comparison](docs/comparison.png) · [History](docs/history.png) · [Account preview](docs/account.png) · [Compact results](docs/compact.png) · [Mobile preview](docs/mobile.png) · [Quick start](#quick-start) · [Türkçe kullanım](#türkçe-kullanım) · [Lighthouse](#lighthouse) · [Test suite](#test-suite) · [Network boundary](#network-boundary)

## Product overview

WebScope runs locally. The default dashboard groups the overall score, coverage, HTTP status, time to first byte, DNS time and body size in one strip. Inspect issue counts by severity, follow the final request waterfall or open a finding for evidence and a suggested fix. The history chart plots measurements in sequence with equal spacing, including numeric scale and an accessible data table. Comparisons include per-device lab metrics when recorded.

WebScope covers performance, SEO, DNS, SSL, security headers, bounded broken-link discovery, passive technology detection, technical findings, local Lighthouse, account history, comparison, JSON export and detailed PDF reporting. Declared technology signals are separated from estimates. Missing measurements are never invented.

![WebScope dashboard](docs/assets/home.png)

## Highlights

- Weighted score with visible coverage and category inputs
- Evidence, impact and actionable fixes for every finding
- LCP, CLS, FCP, Speed Index and TBT from optional local Lighthouse runs
- Turkish and English interface, dark/light themes, responsive layout and reduced motion
- SSRF protection, DNS pinning, timeouts, request budgets and local-only server binding

## Architecture

\`\`\`
Browser UI (public/) -> same-origin JSON/NDJSON -> server.mjs
                                             -> analyzer, DNS/TLS, HTML, crawl
                                             -> optional local Lighthouse gateway
                                             -> SQLite accounts and history
\`\`\`

The app requires Node.js and npm only. Docker, WSL, paid APIs and subscriptions are not required. Optional Lighthouse reuses an existing Chrome, Edge or Chromium installation and never downloads a browser.

## Screens

![Analysis results](docs/assets/results.png)
![SEO checks](docs/assets/seo.png)
![Security checks](docs/assets/security.png)
![Comparison](docs/assets/comparison.png)
![Responsive mobile view](docs/assets/mobile.png)

![Animated product tour](docs/assets/demo.gif)

## Obsidian Black & Emerald Gold

The dark palette uses #050908, #0B1915, #00E89D, #FFB547 and #F3F5F4. The light theme, English and Turkish settings are retained. Select the pause button beside the globe to stop animation. WebScope remembers this preference and follows the operating system's reduced-motion setting.

The build projects the bundled world-atlas coastline data onto a 512 × 256 one-bit map. Canvas rotates the resulting point cloud in 3D. The orbit paths, points and metric icons are decorative. They do not identify server locations or represent network traffic. The renderer stops when the globe is offscreen, the tab is hidden or an account dialog is open. Small screens and compact views use fewer points, fewer orbits and a lower frame rate. All visual assets are local.

Analysis progress advances on server stage messages. Each step represents a phase, independent of its duration. Counters and score rings use the displayed report. The initial example is labeled and dated. Trend lines require two actual measurements. PDF and JSON use the underlying report data, including during transitions.

## Quick start

Use Node.js 22.19 or newer and npm. The base analysis needs no installed browser on the server. Optional local Lighthouse reuses a compatible browser already on this computer. The local app uses built-in SQLite and supports guest scans. No paid service or API key is required.

```sh
npm install
npm start
```

Open [WebScope on this computer](http://127.0.0.1:3000/). The start script builds local assets before serving the app. Change the port with the `PORT` environment variable. Rebuild after changing browser source files. Restart the server after changing backend code.

1. Enter a public URL you have permission to check. Bare domains use HTTPS. Select **Analyze** for a new measurement. The initial example is a dated, saved measurement of example.com. Opening the dashboard makes no third-party requests.
2. Use the eight report views to inspect network phases, SEO, DNS and certificates, header checks, links, Lighthouse, issues and technology. A dash indicates an absent value. Failed requests and partial results are labeled.
3. **Compare** accepts two new URLs or two saved results. Select either URL in the table to inspect its report. Use the refresh control to start another comparison.
4. **History** keeps your latest 20 reports per account or, for local guests, in this browser. Open or delete individual entries. Select a final URL and metric to chart results in measurement order. The chart needs at least two distinct measurements. For Lighthouse the device is selected separately and the measurement date and source appear in the expandable table. The JSON download preserves the API data and diagnostic identifiers. The PDF uses the selected language and includes one section per site.

## Local accounts

**Sign in → Create account** accepts a case-insensitive username (3–32 ASCII letters, digits, underscores or hyphens) and a 12–128 character password. Save it in a password manager. There is no email collection or password recovery. Click your username to sign out, change your password or delete the account. A password change revokes other sessions. Account deletion removes the user, active sessions and reports from the live database.

The local server creates `data/webscope.db` on first run. Override the path with `WS_DB`. Account history is available in other browsers connected to that installation. Guest data stays in its original browser and origin, separate from accounts. To restrict scans to signed-in users, set `WS_REQUIRE_LOGIN=1` before starting. The local server listens only on 127.0.0.1. Keep the data directory outside source control and back it up before changing database paths.

## Türkçe kullanım

Node.js 22.19 veya daha yeni bir sürümle proje klasöründe `npm install` ve ardından `npm start` çalıştır. [Yerel paneli aç](http://127.0.0.1:3000/). Sağ üstten dili ve temayı değiştirebilirsin.

- Kürenin yanındaki duraklatma düğmesi hareketleri kapatır. Tercihin bu tarayıcıda saklanır. Sisteminde azaltılmış hareket açıksa animasyonlar otomatik kapanır. Kıtalar dünya atlasından çizilir. Yörüngeler ve ışıklar görsel amaçlıdır. Sunucu konumu belirtmez.
- **Giriş yap → Hesap oluştur** ile kullanıcı adı ve parola belirle. Hesap başına son 20 analiz saklanır. Misafir geçmişin tarayıcıda ayrı kalır. Parola kurtarma yok. Kullanıcı adına tıklayarak parolanı değiştirebilir, çıkış yapabilir veya hesabını silebilirsin.
- **Site analizi** ekranında izinli bir adres gir. Örnek raporun tarihi alan adının altında görünür. Yenileme düğmesi aynı adres için yeni ölçüm başlatır.
- **Tarama ayarları** altında derinlik 1–3, bağlantı sınırı 1–24 olabilir. Varsayılanlar 1 ve 8. Analiz bitince form küçülür. **Genişlet** ile tekrar açabilirsin.
- **Genel bakış** ekranında puan hesabını aç. SEO ve güvenlik için ağırlıklar 30’ar, HTTP/TLS, TTFB, bağlantılar ve Lighthouse için 10’ar puandır. Eksik kategoriler paydaya alınmaz. Kapsam, hesapta kullanılan toplam ağırlıktır. 2xx dışında veya eksik HTML yanıtında genel puan gösterilmez.
- **Sorunlar** sekmesinde önceliğe göre filtrele ve gözlem, etki ve çözümü incele. **Teknoloji** sekmesinde beyanlar ve tahminler dayanaklarıyla gösterilir.
- Yeni kontroller yinelenen başlık, açıklama ve canonical etiketlerini, HTTP kaynaklarını ve form hedeflerini, boyutu eksik görselleri, yönlendirme zincirlerini ve 5xx dönen bağlantıları raporlar. Bunlar ek puan kesintisi oluşturmaz. 5xx geçici olabilir. Yalnızca doğrulanmış 404 ve 410 yanıtları bozuk bağlantı sayılır.
- **Geçmiş** grafikleri aynı son URL, metrik ve varsa cihaz profili için en az iki farklı ölçüm gerektirir. İkinci bir kayıt için yeni bir site analizi başlat. Her kayıtta cihaz başına en son Lighthouse sonucu tutulur.
- **Karşılaştır** ile iki adresi yeniden ölç veya iki geçmiş kaydını seç. **Geçmiş** ekranından kayıtları tek tek silebilirsin. URL’ler ve sorgu parametreleri geçmişte ve indirilen raporlarda yer alır. Gizli bilgi içeren adresler kullanma.
- **Lighthouse** sekmesinde **Mobil ölç** veya **Masaüstü ölç** düğmesini seç. İsteğe bağlı Lighthouse mevcut Chrome, Edge veya Chromium tarayıcısını kullanır. Tarayıcı bulunamazsa yerel ölçüm düğmeleri gizlenir. Temel analiz çalışmaya devam eder. Gerekirse CHROME_PATH ortam değişkenini tarayıcının çalıştırılabilir dosyasına ayarla. Ayrı, geçici Chrome profili sayfanın betiklerini çalıştırır. Ölçümler cihaz benzetimidir.
- Chrome DevTools üzerinden alınan JSON raporunu içe aktarabilirsin. Kaynak adres son sayfayla eşleşmelidir. **PageSpeed ile ölç** düğmesi adresi Google’a gönderir. Kota dolarsa yerel JSON seçeneği çalışmaya devam eder.
- DNS, TLS ve HTTP ölçümleri analiz sunucusunun ağ koşullarına bağlıdır. Güvenlik değerlendirmesi HTTPS, yanıt başlıkları ve HTML kaynak kodundaki işaretlerle sınırlıdır. Yerel Node.js sunucusunu doğrudan internete açma.

## Measurements

| View | Method and interpretation |
| --- | --- |
| Overview | Final-hop HTTP status, DNS time, time to response headers, received body bytes, cache metadata and source asset counts. TCP and TLS come from socket events. Response wait is the remaining time to headers. The chart uses the final request and DNS, while total analysis includes redirects and auxiliary checks. |
| SEO | htmlparser2 processes up to 1 MiB of uncompressed UTF-8 source HTML. Checks title, description, canonical, viewport, H1, language, missing alt attributes, indexing directives and Open Graph title. The source analyzer does not execute scripts. A partial document may have incomplete findings. |
| DNS & SSL | IPv4 answers and TTL, optional AAAA, CNAME, NS and MX records for the exact host, redirect chain, verified certificate, issuer, validity at measurement time, TLS protocol and cipher. A missing DNS record and a failed query are distinct. |
| Security | Informational checks of HTTPS, CSP directives, HSTS lifetime, nosniff, framing, referrer and permissions policy. Review each in context. Passing these checks cannot establish site security. |
| Links | Breadth-first traversal with same-origin checks at every hop. Depth 1 means direct links. Set 1–3 levels and 1–24 total target URLs. Defaults are depth 1 and 8 links. Up to 300 candidate anchors per document, 1,000 unique candidates overall, two concurrent probes, 48 HTTP requests including retries and redirects. Follows base URLs and skips fragments and nofollow links. Intermediate HTML uses GET up to 256 KiB. Leaf checks retry HEAD with GET for 405, 501, 404 and 410. Only final 404 and 410 count as broken. Access restrictions, timeouts and cross-origin redirects stay uncertain. |
| Lighthouse | Separate browser lab metrics and category scores. Network timings alone cannot yield Lighthouse scores or field Core Web Vitals. |
| Issues | Filter critical, medium and low findings. Each finding includes technical evidence, likely impact and an action. Additional findings flag duplicate title, description and canonical elements, HTTP assets on HTTPS pages, explicit HTTP form actions, missing image dimensions, redirect chains and 5xx link responses. They affect triage, without an extra score penalty. |
| Technology | Server and generator declarations, resource paths and CDN-related header names from the requested page. Indirect indicators are estimates. A declaration can be spoofed and no signal proves absence. No additional probing. |

## Scoring

WebScope uses its own weighted diagnostic score. The calculation is available under **How is it scored?** and in the PDF. Only a complete 2xx HTML response receives a composite score. The formula is `round(100 × sum(weight × earned / possible) / sum(included weights))`. Round only the final value. Coverage shows the sum of included weights. Compare reports with similar coverage, device profiles and crawl settings.

| Category | Weight | Earned / possible |
| --- | ---: | --- |
| SEO | 30 | Passed source checks / 9 |
| Security | 30 | Passed HTTPS and header checks / 7 |
| HTTP and TLS | 10 | 1 for 2xx, plus 1 for at least 14 days remaining when a certificate is present |
| TTFB | 10 | 1 for at most 800 ms |
| Links | 10 | Successful / (successful + broken) |
| Lighthouse | 10 | Latest performance score per device / 100 per device |

Zero is a measured value. Absent categories, failed measurements and unknown links are excluded. Lab issue thresholds are WebScope targets for both profiles. LCP > 2,500 ms, CLS > 0.1, FCP > 1,800 ms, Speed Index > 3,400 ms and TBT > 200 ms trigger advice without a second score penalty. Plain HTTP, a non-2xx response or a certificate with fewer than 14 days are critical. Other rules have explicit severity in [assessment.js](public/assessment.js).

## Lighthouse

Choose **Mobile audit** or **Desktop audit** on the Lighthouse tab to run a fresh local browser session. WebScope looks for Chrome, Edge or Chromium in standard locations, or uses the explicit `CHROME_PATH` executable. If none is found the local controls are hidden. The app never downloads a browser. Runs are optional and sequential. JavaScript runs in a temporary browser profile. A scan keeps the latest result per device, including imports and PageSpeed. To keep a performance timeline, run a fresh site analysis before repeating the device test. Existing 0.2 records still open. Missing legacy measurements show a dash.

The device profiles simulate page loads. CPU load, network policy and blocked resources can affect lab scores. The final page must match the requested report URL. A failed run leaves earlier, dated results intact.

**Local import** reads a file in the browser. For a saved account report, the dashboard submits the extracted summary for storage. Open the same final page in Chrome DevTools, generate a Lighthouse navigation report and export JSON. Choose **Import JSON** on the Lighthouse tab. Up to 16 MiB is read locally. Only the score summary, measurement metadata and FCP, LCP, Speed Index, TBT and CLS are retained. The importer checks the final URL including the path and query. Use reports from a trusted source. Imported files are not signed.

**Run PageSpeed** explicitly sends the final address to [Google PageSpeed Insights](https://developers.google.com/speed/docs/insights/v5/get-started) for a mobile run. Shared quota may return HTTP 429. An optional server environment variable `PAGESPEED_API_KEY` can supply your own quota. Keep the key out of client files and source control. An unsuccessful run cannot produce replacement scores.

The included sample was collected from example.com with WebScope and separate Lighthouse 13.8.0 mobile and desktop runs. `npm run sample` refreshes the example with both profiles. Use `npm run sample -- --network-only` to omit Chrome. Rebuild to display it.

## Network boundary

- The native HTTP server binds to IPv4 loopback. Host and browser Origin checks, JSON-only requests, 4 KiB input limit, two concurrent operations, 20 starts per rolling minute per process. No cross-origin API access. Static asset allowlist and same-origin CSP.
- The destination policy accepts public HTTP/HTTPS with standard ports and no credentials. It canonicalizes hostnames, rejects non-public IPv4 ranges and addresses assigned to this computer’s interfaces, checks every A answer and pins the connection to one validated IPv4 address with the original Host, SNI and TLS verification. IPv6 data is display-only. Up to three redirects are validated independently. Link probes enforce the original origin on every hop. The fixed PageSpeed provider never follows redirects.
- Main analysis budget of 30 seconds, eight seconds per main request and a 1 MiB body limit. Default link probes share seven seconds. Wider or deeper crawls share 14 seconds. PageSpeed uses a separate 70-second budget. Closing the client cancels pending network work. Results are treated as text. The analyzer sends no browser cookies.
- One local Lighthouse job at a time, 60-second cancellation timer. Chrome uses a pipe, a temporary profile and an ephemeral loopback HTTP gateway. The gateway validates each HTTP destination and TLS tunnel, pins public IPv4, allows only HTTP on 80 and CONNECT on 443, limits concurrent client sockets to 28, caps attempts at 140 and counts up to 32 MiB of tunnel traffic and HTTP body data. An additional page DevTools counter allows 300 HTTP(S) request events. The proxy cannot inspect encrypted request paths. Chrome verifies TLS. Direct DNS, QUIC and non-proxied WebRTC UDP are restricted. The [Chromium proxy documentation](https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md) describes the explicit loopback bypass override. The native process has no OS-level resource quotas. Use trusted, authorized targets for local browser runs. Keep the browser sandbox enabled. These application checks cannot account for all custom network routes or DNS configurations. Keep the server local.
- Full URLs, including query parameters, may be present in history and exports. Avoid secrets and signed URLs. SQLite stores reports, salted scrypt verifiers and hashed session tokens. Cookies are HttpOnly and SameSite=Strict, on the local server. Sessions expire after seven days, with at most five per account. See the [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) guides.

## Test suite

```sh
npm test
npm run build
npm run e2e
npm audit
```

The Node suite is offline. Playwright uses installed Google Chrome by default and a separate loopback server on port 3317. Set `WS_BROWSER=msedge` for Playwright with an existing Edge installation. The local audit engine finds a supported browser independently. Live browser checks visit example.com and example.org. Set `WS_LIGHTHOUSE` to an absolute path to a matching example.com JSON report to exercise import in that test. Run `npm run e2e -- --grep-invert "live analysis"` without external site access. Automated axe checks cover selected views and do not replace manual accessibility review.

## Project guide

| Path | Responsibility |
| --- | --- |
| `server.mjs`, `lib/limits.mjs` | Asset routing, API, origins and process budgets |
| `lib/accounts.mjs`, `public/account.js` | SQLite ownership, session lifecycle and bilingual controls |
| `lib/jobs.mjs`, `lib/browser-path.mjs` | Local analysis selection and optional browser discovery |
| `analyzer.mjs`, `lib/network.mjs`, `lib/inspect.mjs` | Bounded requests, DNS, TLS, source parsing and diagnostics |
| `lib/crawl.mjs`, `lib/technology.mjs` | Crawl budgets and passive evidence |
| `lib/local.mjs`, `lib/browser-network.mjs`, `lib/lighthouse.mjs`, `public/lighthouse.js` | Local browser, gateway, PageSpeed and report validation |
| `public/` | Dashboard, translated reports and lazy-loaded PDF writer |
| `public/scene.js`, `public/visuals.js` | Canvas globe, motion settings, SVG emblems and accessible counters |
| `build.mjs`, `lib/globe.mjs` | esbuild bundles, local Space Grotesk and Inter assets and a compact land mask generated from world-atlas geometry |
| `test/`, `e2e/` | Unit, HTTP API and browser checks |

Read `GET /api/session` for the current name, session tag, expiry, browser availability and sign-in requirement. Preserve cookies, send the matching Origin on writes and send the session tag as `X-WebScope-Session` on signed-in requests. Refresh the tag after authentication changes. Use `POST /api/auth/register` or `/api/auth/login` with name and password, `/api/auth/password` with password and next, `/api/auth/logout` with an empty object and `/api/auth/delete` with password. Account history uses `GET /api/history`, `POST /api/history/delete` with id and `POST /api/history/lab` with id and an imported lab summary. Include the owned report id when measuring Lighthouse to update history.

All POST routes take JSON. `/api/analyze` accepts `{"url":"https://example.com/","depth":1,"limit":8}`. `/api/local` accepts `{"url":"https://example.com/","device":"desktop"}` or mobile. `/api/lighthouse` takes a URL and contacts Google. Stable error codes are returned as `error`. With `Accept: application/x-ndjson` the server streams stage objects and one final result or error. The standard API returns raw diagnostics. The dashboard derives translated findings and scores at display and export time. See [sample output](public/sample.json), [plan](PLAN.md), [task log](TASKS.md) and [third-party notices](docs/NOTICE.md).

The GitHub workflow checks Node 22 and 24, with offline browser scenarios on Node 24. Check [the verification log](TASKS.md) for which tests have run.
