import { expect, test } from "@playwright/test";
import { generateRoom } from "../src/core/room";

test("the stats screen counts a finished room and doesn't count itself", async ({ page }) => {
  const { start } = generateRoom("e2e-1", 1);
  await page.goto("/?seed=e2e-1");
  await page.getByRole("button", { name: "Lights on" }).click();
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "dark");
  const box = (await page.locator("#room").boundingBox())!;
  await page.mouse.move(box.x + (start.x / 100) * box.width, box.y + (start.y / 150) * box.height);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "reveal");
  await page.goto("/?stats=1");
  await page.reload();
  const value = (label: string) => page.locator(`dt:text-is("${label}") + dd`);
  await expect(value("Sessions")).toHaveText("1");
  await expect(value("Days played")).toHaveText("1");
  await expect(value("Rooms played")).toHaveText("1");
  await expect(value("Rooms in the first session")).toHaveText("1");
  await expect(value("Endless runs")).toHaveText("1");
  await expect(value("Level reached in each run")).toHaveText("1");
  await page.screenshot({ path: test.info().outputPath("stats.png") });
});
