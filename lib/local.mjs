import { browserPath } from "./browser-path.mjs";
import { normalize, resolveHost, DiagnosticError } from "./network.mjs";
import { openGateway } from "./browser-network.mjs";
import { summarize } from "../public/lighthouse.js";
let running = false;
export function launchOptions(port) {
  return {
    executablePath: browserPath(),
    headless: true,
    pipe: true,
    timeout: 12000,
    acceptInsecureCerts: false,
    args: [
      "--proxy-server=http://127.0.0.1:" + port,
      "--proxy-bypass-list=<-loopback>",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      "--disable-quic",
      "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
      "--disable-background-networking",
      "--disable-sync",
      "--disable-extensions",
      "--disable-component-update",
      "--disable-breakpad",
      "--no-first-run",
      "--disable-default-apps",
      "--js-flags=--max-old-space-size=256",
    ],
  };
}
export async function localMeasure(
  raw,
  parent,
  { device = "mobile", stage = () => {} } = {},
) {
  if (!["mobile", "desktop"].includes(device))
    throw new DiagnosticError("invalid");
  if (running) throw new DiagnosticError("busy");
  const target = normalize(raw);
  const control = new AbortController();
  const { signal } = control;
  const cancel = () => control.abort(new DiagnosticError("timeout"));
  parent.throwIfAborted();
  running = true;
  parent.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, 60000);
  let gateway, browser;
  const terminate = () => browser?.process()?.kill();
  try {
    stage("dns");
    await resolveHost(target, signal);
    const [{ default: puppeteer }, { default: lighthouse, desktopConfig }] =
      await Promise.all([import("puppeteer-core"), import("lighthouse")]);
    gateway = await openGateway(control);
    stage("chrome");
    try {
      if (!browserPath()) throw new DiagnosticError("chrome");
      browser = await puppeteer.launch(launchOptions(gateway.port));
    } catch {
      throw new DiagnosticError("chrome");
    }
    signal.addEventListener("abort", terminate, { once: true });
    signal.throwIfAborted();
    const page = await browser.newPage();
    const cdp = await page.createCDPSession();
    await cdp.send("Browser.setDownloadBehavior", { behavior: "deny" });
    // HTTP/2 multiplexes many page requests inside one CONNECT tunnel.
    let count = 0;
    cdp.on("Network.requestWillBeSent", ({ request }) => {
      if (/^https?:/i.test(request.url) && ++count > 300)
        control.abort(new DiagnosticError("budget"));
    });
    await cdp.send("Network.enable");
    stage(device);
    const result = await lighthouse(
      target.href,
      {
        logLevel: "error",
        output: "json",
        maxWaitForLoad: 25000,
        maxWaitForFcp: 15000,
        onlyCategories: [
          "performance",
          "accessibility",
          "best-practices",
          "seo",
        ],
      },
      device === "desktop" ? desktopConfig : undefined,
      page,
    );
    signal.throwIfAborted();
    stage("report");
    const report = summarize(result?.lhr, target.href, "Lighthouse");
    if (report.device !== device || report.scores.performance == null)
      throw new DiagnosticError("local");
    return report;
  } catch (e) {
    if (signal.aborted) throw signal.reason;
    if (e instanceof DiagnosticError) throw e;
    throw new DiagnosticError("local", { cause: e });
  } finally {
    clearTimeout(timer);
    parent.removeEventListener("abort", cancel);
    signal.removeEventListener("abort", terminate);
    gateway?.close();
    if (browser) {
      const kill = setTimeout(terminate, 2000);
      try {
        await browser.close();
      } catch {
        terminate();
      } finally {
        clearTimeout(kill);
      }
    }
    running = false;
  }
}
