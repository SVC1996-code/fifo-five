import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  use: { baseURL: "http://127.0.0.1:5186", headless: true },
  webServer: {
    command: "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5186 --strictPort",
    env: { FIVE_DB: ":memory:" },
    url: "http://127.0.0.1:5186",
    reuseExistingServer: false,
  },
});
