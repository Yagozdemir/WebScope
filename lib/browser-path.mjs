import { existsSync } from "node:fs";
import { join } from "node:path";

// Inspect conventional local paths only. No downloads or executable discovery via a shell.
export function browserPath() {
  if (process.env.CHROME_PATH)
    return existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : null;
  const roots = [
    process.env.ProgramFiles,
    process.env["ProgramFiles(x86)"],
    process.env.LOCALAPPDATA,
  ].filter(Boolean);
  const candidates =
    process.platform === "win32"
      ? [
          "Google/Chrome/Application/chrome.exe",
          "Microsoft/Edge/Application/msedge.exe",
        ].flatMap((file) => roots.map((root) => join(root, file)))
      : process.platform === "darwin"
        ? ["Google Chrome", "Chromium", "Microsoft Edge"].map(
            (app) => "/Applications/" + app + ".app/Contents/MacOS/" + app,
          )
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/usr/bin/microsoft-edge",
          ];
  return candidates.find((file) => existsSync(file)) ?? null;
}
