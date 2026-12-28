import { expect, test } from "@playwright/test";

test("plays offline after the first load", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Lights on" }).click();
  await expect(page.locator("#app")).toHaveAttribute("data-phase", "viewing");
  await page.goto("/?stats=1");
  await expect(page.getByText("Sessions")).toBeVisible();
});

test("the test parameters do nothing in the real build", async ({ page }) => {
  await page.goto("/?seed=e2e-1&today=2031-05-05T12:00:00");
  await expect(page.getByRole("button", { name: "Lights on" })).toBeVisible();
  await expect(page.locator("#mode")).not.toHaveText(/#15\d\d/);
});
