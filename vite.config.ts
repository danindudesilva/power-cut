import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { UI } from "./src/render/theme";

/** Only link previews use this, so there is no reason to download it for offline play. */
const NOT_OFFLINE = ["preview.png", "sw.js"];

/** Puts the theme's colours in the page itself, so it never shows without them. */
function theme(): Plugin {
  const names = Object.entries(UI).map(([name, value]) => `--${name}:${value}`);
  return {
    name: "theme",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { name: "theme-color", content: UI.page }, injectTo: "head" },
      { tag: "style", children: `:root{${names.join(";")}}`, injectTo: "head-prepend" },
    ],
  };
}

/** Writes sw.js with the list of built files. Its version changes when any file does. */
function offline(): Plugin {
  return {
    name: "offline",
    apply: "build",
    writeBundle({ dir }) {
      const files = readdirSync(dir!, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(dir!, join(f.parentPath, f.name)).split(sep).join("/"))
        .filter((f) => !NOT_OFFLINE.includes(f))
        .sort();
      const hash = createHash("sha256");
      for (const file of files) hash.update(file).update(readFileSync(join(dir!, file)));
      const worker = readFileSync("src/platform/service-worker.js", "utf8")
        .replace("__VERSION__", hash.digest("hex").slice(0, 12))
        .replace("__FILES__", JSON.stringify(files.map((f) => `./${f}`)));
      writeFileSync(join(dir!, "sw.js"), worker);
    },
  };
}

export default defineConfig({
  // Relative links, because GitHub Pages serves the game from /power-cut/.
  base: "./",
  build: { target: ["chrome87", "safari14"] },
  plugins: [theme(), offline()],
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
