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
  await expect(page.getByRole("status")).toContainText("You reached the candle.");
  await expect(page.getByRole("status")).toContainText("No bumps");
  await expect(page.getByText("Lives 3")).toBeVisible();
  await page.getByRole("button", { name: "Next room" }).click();
  await expect(page.getByText("Level 2")).toBeVisible();
});

test("dragging straight at the candle bumps into something", async ({ page }) => {
  const expected = bumps([room.start, room.candle], room.items).length;
  expect(expected).toBeGreaterThan(0);
  await walk(page, [room.start, room.candle]);
  await expect(page.getByRole("status")).toContainText(
    `${expected} bump${expected === 1 ? "" : "s"} in`,
  );
  await expect(page.getByText(`Lives ${Math.max(0, 3 - expected)}`)).toBeVisible();
});
