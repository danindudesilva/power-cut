import { defineConfig } from "@playwright/test";

const url = "http://localhost:5199";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: "60%",
  use: {
    browserName: "chromium",
    baseURL: url,
    viewport: { width: 360, height: 740 },
    hasTouch: true,
  },
  webServer: {
    command: "npm run dev -- --port 5199 --strictPort --bypass-lock",
    url,
  },
});
