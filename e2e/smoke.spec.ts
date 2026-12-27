import { expect, test } from "@playwright/test";

test("the page loads without errors", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Power Cut" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("home-360x740.png") });
  expect(errors).toEqual([]);
});
