import { expect, open, settle, tab, test } from "./fixtures.ts";

const PLAY_MS = 6000;

test.describe("playback", () => {
  test.beforeEach(async ({ page }) => open(page));

  for (const mode of ["Remain", "Fade out"]) {
    test(`mid-playback, ${mode}`, async ({ page }) => {
      await page.getByRole("button", { name: mode }).click();
      await page.getByRole("button", { name: "4×" }).click();
      await page.getByRole("button", { name: "Play through time" }).click();
      await settle(page, PLAY_MS);
      const slug = mode.toLowerCase().replace(" ", "-");
      await expect(page.locator("#map")).toHaveScreenshot(`play-${slug}.png`);
      await expect(page.locator(".ctls")).toHaveScreenshot(`play-${slug}-controls.png`);
      expect(await page.locator("#pbDate").innerText()).toMatchSnapshot(`play-${slug}-date.txt`);
    });
  }

  test("paused, then stopped", async ({ page }) => {
    await page.getByRole("button", { name: "Play through time" }).click();
    await settle(page, PLAY_MS);
    await page.getByRole("button", { name: "Pause playback" }).click();
    await settle(page);
    await expect(page.locator(".pbar")).toHaveScreenshot("paused-bar.png");
    await page.getByRole("button", { name: "Stop and restore the time window" }).click();
    await settle(page);
    await expect(page.locator("#tRead")).toHaveText("Apr 1988 to Oct 2026");
    await expect(page.locator("#pbStop")).toBeHidden();
  });

  test("mid-playback on the orbit tab", async ({ page }) => {
    await tab(page, "Where they came from");
    await page.locator("#tPre").getByRole("button", { name: "Last 10 years" }).click();
    await page.getByRole("button", { name: "Play through time" }).click();
    await settle(page, PLAY_MS);
    await expect(page.locator("#orbit")).toHaveScreenshot("play-orbit.png");
  });
});
