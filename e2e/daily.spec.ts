import { expect, test, type Page } from "@playwright/test";
import { SKIP_GUARD_MS } from "../src/core/config";
import { DAILY_LEVEL, bumps, generateRoom, type Point } from "../src/core/room";

const at = (day: number, time = "12:00:00") => `/?today=2027-01-${String(day).padStart(2, "0")}T${time}`;
const phase = (page: Page, name: string) =>
  expect(page.locator("#app")).toHaveAttribute("data-phase", name);
const shot = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(`${name}.png`) });

async function drag(page: Page, points: Point[]) {
  await page.getByRole("button", { name: "Lights on" }).click();
  await phase(page, "dark");
  const box = (await page.locator("#room").boundingBox())!;
  const to = (p: Point) =>
    [box.x + (p.x / 100) * box.width, box.y + (p.y / 150) * box.height] as const;
  await page.mouse.move(...to(points[0]));
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...to(p), { steps: 4 });
  await page.mouse.up();
  await phase(page, "reveal");
  await page.waitForTimeout(SKIP_GUARD_MS + 100);
  await page.locator("#room").click();
  await phase(page, "result");
}

test("one attempt a day, and no Daily button after it", async ({ page }) => {
  const room = generateRoom("daily-5", DAILY_LEVEL);
  await page.goto(at(5));
  await page.getByRole("button", { name: "Daily #5" }).click();
  await shot(page, "daily-ready");
  await drag(page, room.solution);
  await expect(page.getByText("Streak 1")).toBeVisible();
  const popup = page.getByRole("dialog");
  await expect(popup.locator("#success")).toBeVisible();
  await expect(popup.getByText(/^Next room in 1[12]:\d\d:\d\d$/)).toBeVisible();
  await expect(popup.getByRole("button", { name: "Share" })).toBeVisible();
  await expect(popup.getByRole("button", { name: "Endless" })).toBeVisible();
  await shot(page, "daily-result");

  await popup.getByRole("button", { name: "Endless" }).click();
  await phase(page, "ready");
  await expect(page.locator("#mode")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: "Lights on" })).toBeVisible();
  await expect(page.locator("#mode")).toBeHidden();
  // The next day it's back.
  await page.goto(at(6));
  await page.getByRole("button", { name: "Daily #6" }).click();
  await expect(page.getByText("Streak 1")).toBeVisible();
});

test("a result left open offers the new room at midnight", async ({ page }) => {
  test.setTimeout(40_000);
  await page.goto(at(5, "23:59:46"));
  await page.getByRole("button", { name: "Daily #5" }).click();
  await drag(page, generateRoom("daily-5", DAILY_LEVEL).solution);
  await expect(page.getByText("A new room is ready.")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Daily #6" }).click();
  await phase(page, "ready");
  await expect(page.getByText("Daily #6")).toBeVisible();
  await expect(page.getByText("Streak 1")).toBeVisible();
});

test("reloading during the attempt gives one more try, then none", async ({ page }) => {
  await page.goto(at(8));
  await page.getByRole("button", { name: "Daily #8" }).click();
  await page.getByRole("button", { name: "Lights on" }).click();
  await phase(page, "viewing");
  await page.reload();
  await phase(page, "ready");
  await expect(page.getByText("last try")).toBeVisible();
  await page.getByRole("button", { name: "Lights on" }).click();
  await phase(page, "viewing");
  await page.reload();
  // The attempt is used up.
  await expect(page.getByRole("button", { name: "Lights on" })).toBeVisible();
  await expect(page.locator("#mode")).toBeHidden();
});

test("copies the result when there is no share sheet, and keeps the endless run", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["share", "canShare"])
      Object.defineProperty(navigator, name, { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (t: string) => void ((window as any).copied = t) },
    });
  });
  const room = generateRoom("daily-9", DAILY_LEVEL);
  const straight = [room.start, room.candle];
  await page.goto(at(9));
  await page.getByRole("button", { name: "Daily #9" }).click();
  await drag(page, straight);
  await shot(page, "daily-bumpy");
  await expect(page.locator("#details")).toHaveText(/^\d bumps?$/);
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const lines = (await page.evaluate(() => (window as any).copied as string)).split("\n");
  expect(lines[0]).toBe("Power Cut #9");
  expect(lines[1].match(/💥/gu)).toHaveLength(bumps(straight, room.items).length);
  expect(lines[2]).toMatch(/^\d bumps? in \d+\.\ds$/);
  expect(lines[3]).toBe(new URL("/", page.url()).href);
  await page.getByRole("button", { name: "Endless" }).click();
  await phase(page, "ready");
  await expect(page.getByText("Level 1")).toBeVisible();

  // The same result can still be shared from here, also after a reload, until the day is over.
  const icon = page.getByRole("button", { name: "Share Daily #9" });
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await page.evaluate(() => void ((window as any).copied = null));
    await icon.click();
    await expect(icon).toContainText("Copied");
    await shot(page, `share-icon-${reload}`);
    expect(await page.evaluate(() => (window as any).copied as string)).toBe(lines.join("\n"));
  }
  const box = (await icon.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
  await page.getByRole("button", { name: "Lights on" }).click();
  await expect(icon).toBeHidden();
  await page.goto(at(10));
  await expect(page.getByRole("button", { name: "Daily #10" })).toBeVisible();
  await expect(page.locator("#share-daily")).toBeHidden();
});

test("shares a 1080 x 1350 image", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: async (data: ShareData) => {
        const size = await createImageBitmap(data.files![0]);
        (window as any).shared = [data.files![0].type, size.width, size.height, data.text];
      },
    });
  });
  await page.goto(at(9));
  await page.getByRole("button", { name: "Daily #9" }).click();
  await drag(page, generateRoom("daily-9", DAILY_LEVEL).solution);
  await page.getByRole("button", { name: "Share" }).click();
  await expect.poll(() => page.evaluate(() => (window as any).shared)).toEqual([
    "image/png",
    1080,
    1350,
    expect.stringContaining("🛏️ ✨ 🕯️"),
  ]);
});

test("there is no daily room before launch day", async ({ page }) => {
  await page.goto("/?today=2026-12-31T23:59:58");
  await expect(page.getByRole("button", { name: "Lights on" })).toBeVisible();
  await expect(page.locator("#mode")).toBeHidden();
  await expect(page.getByRole("button", { name: "Daily #1" })).toBeVisible();
});

test("plays when storage is blocked", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    }),
  );
  await page.goto(at(9));
  await page.getByRole("button", { name: "Daily #9" }).click();
  await drag(page, generateRoom("daily-9", DAILY_LEVEL).solution);
  await expect(page.getByText("Streak 1")).toBeVisible();
  await page.getByRole("button", { name: "Endless" }).click();
  await phase(page, "ready");
  await expect(page.locator("#mode")).toBeHidden();
  expect(errors).toEqual([]);
});
