import { expect, open, settle, test } from "./fixtures.ts";

test.describe("impact map", () => {
  test.beforeEach(async ({ page }) => open(page));

  test("initial view, light", async ({ page }) => {
    await expect(page).toHaveScreenshot("initial-light.png", { fullPage: true });
  });

  test("initial view, dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await settle(page);
    await expect(page).toHaveScreenshot("initial-dark.png", { fullPage: true });
  });

  test("zoomed flat map", async ({ page }) => {
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Zoom in" }).click();
    await settle(page);
    await expect(page.locator("#map")).toHaveScreenshot("zoomed.png");
  });

  test("globe", async ({ page }) => {
    await page.getByRole("button", { name: "Globe" }).click();
    await settle(page);
    await expect(page.locator("#map")).toHaveScreenshot("globe.png");
    await expect(page.locator("#mapHint")).toHaveText(/drag to turn the globe/);
  });

  test("globe, spin off and zoomed", async ({ page }) => {
    await page.getByRole("button", { name: "Globe" }).click();
    await page.getByRole("button", { name: "Spin" }).click();
    await page.getByRole("button", { name: "Zoom in" }).click();
    await settle(page);
    await expect(page.locator("#map")).toHaveScreenshot("globe-zoomed.png");
  });

  test("linear sizing", async ({ page }) => {
    await page.getByRole("button", { name: "Linear" }).click();
    await settle(page);
    await expect(page.locator("#map")).toHaveScreenshot("linear.png");
    await expect(page.locator("#sizeLeg")).toHaveText("1 kt 10 kt 100 kt");
  });

  test("Tunguska on", async ({ page }) => {
    await page.getByRole("button", { name: "Tunguska, 1908" }).click();
    await settle(page);
    await expect(page.locator("#map")).toHaveScreenshot("tunguska.png");
  });

  test("Wikipedia only", async ({ page }) => {
    await page.getByRole("button", { name: "Only events with a Wikipedia article" }).click();
    await settle(page);
    await expect(page.locator("#map")).toHaveScreenshot("wikipedia-only.png");
    await expect(page.locator(".figs").first()).toHaveScreenshot("wikipedia-only-figures.png");
  });

  for (const preset of ["Under 1 kt", "10 kt and up"]) {
    test(`energy preset: ${preset}`, async ({ page }) => {
      await page.locator("#ePre").getByRole("button", { name: preset }).click();
      await settle(page);
      const slug = preset.toLowerCase().replace(/\W+/g, "-");
      await expect(page.locator("#map")).toHaveScreenshot(`energy-${slug}.png`);
      await expect(page.locator(".ctls")).toHaveScreenshot(`energy-${slug}-controls.png`);
      expect(await page.locator(".figs").first().innerText()).toMatchSnapshot(
        `energy-${slug}-figures.txt`,
      );
    });
  }

  for (const preset of ["1994–2013, as in the JPL map", "Last 10 years"]) {
    test(`time preset: ${preset}`, async ({ page }) => {
      await page.locator("#tPre").getByRole("button", { name: preset }).click();
      await settle(page);
      const slug = preset.slice(0, 9).toLowerCase().replace(/\W+/g, "-");
      await expect(page.locator("#map")).toHaveScreenshot(`time-${slug}.png`);
      await expect(page.locator(".ctls")).toHaveScreenshot(`time-${slug}-controls.png`);
      expect(await page.locator(".figs").first().innerText()).toMatchSnapshot(
        `time-${slug}-figures.txt`,
      );
    });
  }
});
