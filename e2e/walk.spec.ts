import { expect, test, type Page } from "@playwright/test";
import { SKIP_GUARD_MS } from "../src/core/config";
import { strings } from "../src/strings";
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
}

async function walkToResult(page: Page, points: Point[]) {
  await walk(page, points);
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "result");
  await page.waitForTimeout(300);
  await page.screenshot({ path: test.info().outputPath("4-result.png") });
}

/** True when the card covers the middle of the room. */
async function coversRoom(page: Page) {
  const room = (await page.locator("#room").boundingBox())!;
  const card = (await page.locator("#card").boundingBox())!;
  const middle = room.y + room.height / 2;
  return card.y < middle && card.y + card.height > middle;
}

test("dragging along the solution clears level 1", async ({ page }) => {
  await walkToResult(page, room.solution);
  expect(Object.values(strings.titles).flat()).toContain(await page.locator("#success").textContent());
  await expect(page.locator("#message")).not.toContainText(/bump|\d/);
  expect(await coversRoom(page)).toBe(true);
  await expect(page.getByRole("button", { name: "Show me" })).toBeHidden();
  await expect(page.getByText("Lives 3")).toBeVisible();
  await page.getByRole("button", { name: "Next room" }).click();
  await expect(page.getByText("Level 2")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("dragging straight at the candle bumps into something", async ({ page }) => {
  const expected = bumps([room.start, room.candle], room.items).length;
  expect(expected).toBeGreaterThan(0);
  await walkToResult(page, [room.start, room.candle]);
  const left = 3 - expected;
  await expect(page.getByRole("dialog")).toContainText(
    left > 0 ? `You have only ${left} bump${left === 1 ? "" : "s"} left.` : "No lives left.",
  );
  await expect(page.locator("#message")).not.toContainText(/\d\.\ds/);
  await expect(page.locator("#success")).toBeHidden();
  await expect(page.getByText(`Lives ${Math.max(0, 3 - expected)}`)).toBeVisible();
  await page.getByRole("button", { name: "Show me" }).click();
  await expect(page.getByRole("button", { name: "Show me" })).toBeHidden();
  await expect(page.getByRole("dialog")).toBeHidden();
  const canvas = (await page.locator("#room").boundingBox())!;
  const card = (await page.locator("#card").boundingBox())!;
  expect(card.y).toBeGreaterThanOrEqual(canvas.y + canvas.height);
  await expect(page.locator("#button")).toBeVisible();
});

test("a double tap that skips the reveal doesn't also start the next room", async ({ page }) => {
  await walk(page, room.solution);
  await page.waitForTimeout(SKIP_GUARD_MS + 100);
  // Taps where the button will be, straight after the tap that opens the pop-up.
  const where = await page.evaluate(() => {
    const canvas = document.querySelector("#room")!;
    canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    return new Promise<{ hit: string; phase: string }>((done) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const box = document.querySelector("#button")!.getBoundingClientRect();
          const el = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)!;
          (el as HTMLElement).click?.();
          done({ hit: el.id, phase: document.querySelector<HTMLElement>("#app")!.dataset.phase! });
        }),
      ),
    );
  });
  expect(where.phase).toBe("result");
  expect(where.hit).not.toBe("button");
  await page.waitForTimeout(100);
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "result");
  await page.getByRole("button", { name: "Next room" }).click();
  await expect(page.getByText("Level 2")).toBeVisible();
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
  await walkToResult(page, [room.start, room.candle]);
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
