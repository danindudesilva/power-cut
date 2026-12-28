import { expect, test, type Page } from "@playwright/test";
import { bumps, generateRoom, type Point } from "../src/core/room";

const SEED = "e2e-1";
const room = generateRoom(SEED, 1);

/** Turns the lights on, waits for the dark, then drags through the points. */
async function walk(page: Page, points: Point[]) {
  const app = page.locator("#app");
  await page.goto(`/?seed=${SEED}`);
  await expect(app).toHaveAttribute("data-phase", "ready");
  await page.screenshot({ path: test.info().outputPath("1-ready.png") });
  await page.getByRole("button", { name: "Lights on" }).click();
  await expect(app).toHaveAttribute("data-phase", "viewing");
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("2-viewing.png") });
  await expect(app).toHaveAttribute("data-phase", "dark");

  const box = (await page.locator("#room").boundingBox())!;
  const at = (p: Point) =>
    [box.x + (p.x / 100) * box.width, box.y + (p.y / 150) * box.height] as const;
  await page.mouse.move(...at(points[0]));
  await page.mouse.down();
  await expect(app).toHaveAttribute("data-phase", "walking");
  await page.waitForTimeout(200);
  await page.screenshot({ path: test.info().outputPath("3-walking.png") });
  for (const p of points.slice(1)) await page.mouse.move(...at(p), { steps: 4 });
  await page.mouse.up();
  await expect(app).toHaveAttribute("data-phase", "reveal");
  await expect(app).toHaveAttribute("data-phase", "result");
  await page.screenshot({ path: test.info().outputPath("4-result.png") });
}

test("dragging along the solution clears level 1", async ({ page }) => {
  await walk(page, room.solution);
  await expect(page.locator("#message")).toContainText("No bumps in");
  await expect(page.getByRole("button", { name: "Show me" })).toBeHidden();
  await expect(page.getByText("Lives 3")).toBeVisible();
  await page.getByRole("button", { name: "Next room" }).click();
  await expect(page.getByText("Level 2")).toBeVisible();
});

test("dragging straight at the candle bumps into something", async ({ page }) => {
  const expected = bumps([room.start, room.candle], room.items).length;
  expect(expected).toBeGreaterThan(0);
  await walk(page, [room.start, room.candle]);
  await expect(page.locator("#message")).toContainText(
    `${expected} bump${expected === 1 ? "" : "s"} in`,
  );
  await expect(page.getByText(`Lives ${Math.max(0, 3 - expected)}`)).toBeVisible();
  await page.getByRole("button", { name: "Show me" }).click();
  await expect(page.getByRole("button", { name: "Show me" })).toBeHidden();
});

test("the reveal counts the bumps up with reduced motion too", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const lives: string[] = [];
  await page.exposeFunction("seen", (text: string) => lives.push(text));
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () => {
      const el = document.querySelector("#lives")!;
      new MutationObserver(() =>
        (window as unknown as { seen(t: string): void }).seen(el.textContent!),
      ).observe(el, { childList: true });
      (window as unknown as { seen(t: string): void }).seen(el.textContent!);
    }),
  );
  await walk(page, [room.start, room.candle]);
  const hits = bumps([room.start, room.candle], room.items).length;
  const wanted = Array.from({ length: hits + 1 }, (_, i) => `Lives ${Math.max(0, 3 - i)}`);
  expect([...new Set(lives)]).toEqual([...new Set(wanted)]);
});

test("mute is remembered", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Mute", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
});
