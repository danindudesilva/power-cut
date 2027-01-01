import { expect, test, type Page } from "@playwright/test";
import { POPUP_GUARD_MS, SKIP_GUARD_MS } from "../src/core/config";
import { strings } from "../src/strings";
import { bumps, generateRoom, type Point } from "../src/core/room";

const SEED = "e2e-1";
const room = generateRoom(SEED, 1);

/** Turns the lights on, waits for the dark, then drags through the points. */
async function walk(page: Page, points: Point[], seed = SEED) {
  const app = page.locator("#app");
  await page.goto(`/?seed=${seed}`);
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
  // Only the bump count goes below the room now. An empty box there looks broken.
  await expect(page.locator("#card")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
}

async function walkToResult(page: Page, points: Point[], seed = SEED) {
  await walk(page, points, seed);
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

test("Lights on waits in the middle of the room, then gets out of the way", async ({ page }) => {
  await page.goto(`/?seed=${SEED}`);
  const lightsOn = page.getByRole("button", { name: "Lights on" });
  await expect(lightsOn).toBeVisible();
  await expect(page.getByText(strings.help)).toBeVisible();
  expect(await coversRoom(page)).toBe(true);
  await lightsOn.click();
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "viewing");
  await expect(page.locator("#card")).toBeHidden();
  expect(await coversRoom(page)).toBe(false);
});

test("a double tap on Next room doesn't also turn the lights on", async ({ page }) => {
  await walkToResult(page, room.solution);
  await page.waitForTimeout(POPUP_GUARD_MS);
  const hit = await page.evaluate(() => {
    document.querySelector<HTMLElement>("#button")!.click();
    return new Promise<string>((done) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const box = document.querySelector("#button")!.getBoundingClientRect();
          const el = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)!;
          (el as HTMLElement).click?.();
          done(el.id);
        }),
      ),
    );
  });
  expect(hit).not.toBe("button");
  await page.waitForTimeout(100);
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "ready");
  await page.screenshot({ path: test.info().outputPath("5-ready-again.png") });
  await page.getByRole("button", { name: "Lights on" }).click();
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "viewing");
});

test("dragging along the solution clears level 1", async ({ page }) => {
  await walkToResult(page, room.solution);
  expect(Object.values(strings.titles).flat()).toContain(await page.locator("#success").textContent());
  await expect(page.locator("#message")).not.toContainText(/bump|\d/);
  expect(await coversRoom(page)).toBe(true);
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
  expect(left).toBeGreaterThan(0);
  await expect(page.getByRole("dialog")).toContainText(
    `You have only ${left} bump${left === 1 ? "" : "s"} left.`,
  );
  await expect(page.locator("#run-stats")).toBeHidden();
  await expect(page.locator("#message")).not.toContainText(/\d\.\ds/);
  await expect(page.locator("#success")).toBeHidden();
  await expect(page.getByText(`Lives ${Math.max(0, 3 - expected)}`)).toBeVisible();
  await expect(page.locator("#buttons button:visible")).toHaveText(["Next room"]);
});

const hasPaint = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("#confetti")!;
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    return data.some((v) => v > 0);
  });

/** A room where walking straight at the candle uses up all three lives. */
function deadlyRoom() {
  const seeds = Array.from({ length: 200 }, (_, i) => `over-${i}`);
  const seed = seeds.find((s) => {
    const r = generateRoom(s, 1);
    return bumps([r.start, r.candle], r.items).length >= 3;
  })!;
  const { start, candle } = generateRoom(seed, 1);
  return { seed, straight: [start, candle] };
}

test("the end of a run without a new best shows the old one", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("power-cut", JSON.stringify({ version: 1, best: 9 })),
  );
  const { seed, straight } = deadlyRoom();
  await walkToResult(page, straight, seed);
  await expect(page.locator("#run-stats dt")).toHaveText(["Rooms finished", "Best"]);
  await expect(page.locator("#run-stats dd")).toHaveText(["1", "9"]);
  await expect(page.locator("#confetti")).toBeHidden();
});

test("the end of a run shows a title and the numbers on their own lines", async ({ page }) => {
  const { seed, straight } = deadlyRoom();
  await walkToResult(page, straight, seed);
  const popup = page.getByRole("dialog");
  expect(strings.titles.over).toContain(await popup.locator("#success").textContent());
  await expect(popup.locator("#run-stats dt")).toHaveText(["Rooms finished", "New best!"]);
  await expect(popup.locator("#run-stats dd")).toHaveText(["1", "1"]);
  // Confetti falls over the pop-up without getting in the way, then goes.
  const confetti = page.locator("#confetti");
  await expect(confetti).toBeVisible();
  expect(await hasPaint(page)).toBe(true);
  const [rooms, best] = await popup.locator("#run-stats dt").all();
  expect((await best.boundingBox())!.y).toBeGreaterThan((await rooms.boundingBox())!.y);

  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByText("Lives 3")).toBeVisible();
  await expect(page.locator("#run-stats")).toBeHidden();
  await expect(confetti).toBeHidden();
});

test("confetti goes away by itself, and stays away with reduced motion", async ({ page }) => {
  const { seed, straight } = deadlyRoom();
  await walkToResult(page, straight, seed);
  await expect(page.locator("#confetti")).toBeVisible();
  await expect(page.locator("#confetti")).toBeHidden();
  await page.evaluate(() => localStorage.clear());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await walkToResult(page, straight, seed);
  await expect(page.getByText("New best!")).toBeVisible();
  await expect(page.locator("#confetti")).toBeHidden();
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
