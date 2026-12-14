import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 65000,
  expect: { timeout: 25000 },
  use: {
    baseURL: "http://127.0.0.1:3317",
    channel: process.env.WS_BROWSER || "chrome",
  },
  webServer: {
    command: "node server.mjs",
    env: { PORT: "3317", WS_DB: ":memory:" },
    url: "http://127.0.0.1:3317/",
    reuseExistingServer: false,
  },
});
