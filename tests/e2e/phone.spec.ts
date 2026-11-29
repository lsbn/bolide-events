import { expect, open, tab, test } from "./fixtures.ts";

test.use({ viewport: { width: 375, height: 812 } });

test.describe("phone width", () => {
  test.beforeEach(async ({ page }) => open(page));

  test("impact map", async ({ page }) => {
    await expect(page).toHaveScreenshot("phone-map.png", { fullPage: true });
  });

  test("where they came from", async ({ page }) => {
    await tab(page, "Where they came from");
    await expect(page).toHaveScreenshot("phone-orbit.png", { fullPage: true });
  });

  test("how often", async ({ page }) => {
    await tab(page, "How often");
    await expect(page).toHaveScreenshot("phone-freq.png", { fullPage: true });
  });
});
