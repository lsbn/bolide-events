import { expect, open, tab, test } from "./fixtures.ts";

test.describe("ARIA snapshots", () => {
  test.beforeEach(async ({ page }) => open(page));

  test("impact map tab", async ({ page }) => {
    await expect(page.locator("main")).toMatchAriaSnapshot({ name: "map.aria.yml" });
  });

  test("where they came from tab", async ({ page }) => {
    await tab(page, "Where they came from");
    await expect(page.locator("main")).toMatchAriaSnapshot({ name: "orbit.aria.yml" });
  });

  test("how often tab", async ({ page }) => {
    await tab(page, "How often");
    await expect(page.locator("main")).toMatchAriaSnapshot({ name: "freq.aria.yml" });
  });

  test("tabs move with the arrow keys", async ({ page }) => {
    await page.getByRole("tab", { name: "Impact map" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Where they came from" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Where they came from" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "How often" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
