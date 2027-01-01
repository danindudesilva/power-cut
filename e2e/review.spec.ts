// Problems found in review that only show up in a real page.
import { expect, test, type Page } from "@playwright/test";
import { DAILY_LEVEL, generateRoom } from "../src/core/room";

const phase = (page: Page, name: string) =>
  expect(page.locator("#app")).toHaveAttribute("data-phase", name);

/** Pretends the app went to the background and reads the canvas before any new frame. */
const hideAndLook = (page: Page, col: number, row: number) =>
  page.evaluate(
    ([x, y]) => {
      const canvas = document.querySelector<HTMLCanvasElement>("#room")!;
      const look = () => {
        const [r, g, b] = canvas
          .getContext("2d")!
          .getImageData((x / 100) * canvas.width, (y / 150) * canvas.height, 1, 1).data;
        return r + g + b;
      };
      const before = look();
      const lit = canvas.toDataURL();
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      const after = canvas.toDataURL();
      Object.defineProperty(document, "hidden", { value: false, configurable: true });
      return { before, lit, after };
    },
    [col * 10, row * 10],
  );

test("the room is wiped from the screen the moment the app is hidden", async ({ page }) => {
  await page.goto("/?today=2027-01-05T12:00:00");
  await page.getByRole("button", { name: "Daily #5" }).click();
  const picture = () => page.evaluate(() => document.querySelector<HTMLCanvasElement>("#room")!.toDataURL());
  await phase(page, "ready");
  const start = await picture();
  await page.getByRole("button", { name: "Lights on" }).click();
  await phase(page, "viewing");
  await page.waitForTimeout(400);
  const [item] = generateRoom("daily-5", DAILY_LEVEL).items;
  const { before, lit, after } = await hideAndLook(page, item.col + item.w / 2, item.row + item.h / 2);
  expect(before).toBeGreaterThan(0);
  expect(lit === start).toBe(false);
  // Back to the picture from before the lights went on, which shows nothing of this room.
  expect(after === start).toBe(true);
});

test("works on phones without roundRect and when pointer capture is refused", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    delete (CanvasRenderingContext2D.prototype as any).roundRect;
    Element.prototype.setPointerCapture = () => {
      throw new DOMException("", "NotFoundError");
    };
  });
  await page.goto("/?seed=e2e-1");
  await page.getByRole("button", { name: "Lights on" }).click();
  await phase(page, "dark");
  const { start } = generateRoom("e2e-1", 1);
  const box = (await page.locator("#room").boundingBox())!;
  await page.mouse.move(box.x + (start.x / 100) * box.width, box.y + (start.y / 150) * box.height);
  await page.mouse.down();
  await phase(page, "walking");
  expect(errors).toEqual([]);
});

test("one broken frame doesn't freeze the game", async ({ page }) => {
  await page.goto("/?seed=e2e-1");
  await page.evaluate(() => {
    const real = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function () {
      CanvasRenderingContext2D.prototype.fillRect = real;
      throw new Error("one bad frame");
    };
  });
  await page.getByRole("button", { name: "Lights on" }).click();
  await phase(page, "viewing");
  await phase(page, "dark");
});
