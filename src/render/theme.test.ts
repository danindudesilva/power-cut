import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLORS, UI, lineColor, type ColorName } from "./theme";

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

describe("the theme", () => {
  it.each([
    ["text", UI.text, UI.card],
    ["countdown", UI.dim, UI.card],
    ["good title", UI.good, UI.card],
    ["bad title", UI.bad, UI.card],
    ["second button", UI.second, UI.card],
    ["button", UI["button-text"], UI.button],
    ["new best", UI["button-text"], UI.good],
    ["numbers", UI.bad, UI.inset],
    ["stats page", UI["page-text"], UI.page],
    ["stats link", UI["page-accent"], UI.page],
  ])("%s is easy to read", (_, text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each<ColorName>(["fur", "woodTop", "wood", "brass", "cream", "cage", "sofa", "bucket", "pot"])(
    "the outline of %s stands out from the floor",
    (name) => {
      for (const floor of [COLORS.floor, COLORS.floorAlt])
        expect(contrast(lineColor(name), floor)).toBeGreaterThanOrEqual(3);
    },
  );

  it("shows the bed and the candle in the dark", () => {
    expect(contrast(COLORS.bedEdge, COLORS.night)).toBeGreaterThanOrEqual(3);
    expect(contrast(COLORS.flame, COLORS.night)).toBeGreaterThanOrEqual(3);
  });

  it("is the only place with colours", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(ts|css)$/.test(f) && !f.endsWith(".test.ts") && !f.endsWith("theme.ts"))
      .map((f) => `src/${f}`);
    const found = [...files, "index.html"].filter((f) =>
      /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?=["';])|\b(rgb|hsl)a?\(/i.test(readFileSync(f, "utf8")),
    );
    expect(found).toEqual([]);
  });
});
