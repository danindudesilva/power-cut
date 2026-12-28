import { defineConfig } from "@playwright/test";

const dev = "http://localhost:5199";
const built = "http://localhost:5198";
const outDir = "node_modules/.cache/e2e-dist";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  timeout: 20_000,
  workers: "60%",
  use: { baseURL: dev },
  projects: [
    {
      name: "android",
      testIgnore: "offline.spec.ts",
      use: { browserName: "chromium", viewport: { width: 360, height: 740 }, hasTouch: true },
    },
    { name: "built", testMatch: "offline.spec.ts", use: { browserName: "chromium", baseURL: built } },
  ],
  webServer: [
    { command: "npm run dev -- --port 5199 --strictPort --bypass-lock", url: dev },
    {
      command: `npx vite build --outDir ${outDir} && npx vite preview --outDir ${outDir} --port 5198 --strictPort`,
      url: built,
    },
  ],
});
