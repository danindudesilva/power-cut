// Draws the icon and link preview in a real browser and saves them in public/.
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const server = await createServer({ server: { port: 5197, strictPort: true } });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("http://localhost:5197/?stats=1");
const images = await page.evaluate(async () => {
  const { drawIcon, drawPreview } = await import("/scripts/brand.ts");
  const make = (width, height, draw) => {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    draw(canvas.getContext("2d"));
    return canvas.toDataURL("image/png").split(",")[1];
  };
  return {
    "icon-64.png": make(64, 64, (c) => drawIcon(c, 64)),
    "icon-180.png": make(180, 180, (c) => drawIcon(c, 180)),
    "preview.png": make(1200, 630, drawPreview),
  };
});
for (const [name, data] of Object.entries(images))
  writeFileSync(`public/${name}`, Buffer.from(data, "base64"));
await browser.close();
await server.close();
