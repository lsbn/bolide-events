import { centre, CHELYABINSK, expect, open, settle, test } from "./fixtures.ts";

test.describe("map tooltips", () => {
  test.beforeEach(async ({ page }) => open(page));

  test("hovering Chelyabinsk", async ({ page }) => {
    const p = await centre(page, `#ev${CHELYABINSK}`);
    await page.mouse.move(p.x, p.y);
    await settle(page);
    const tip = page.locator("#tipBody");
    await expect(tip).toContainText("Chelyabinsk meteor");
    expect(await tip.innerText()).toMatchSnapshot("chelyabinsk.txt");
    await expect(page.locator("#map")).toHaveScreenshot("chelyabinsk-hover.png");
  });

  test("pinned tooltip with its Wikipedia link", async ({ page }) => {
    const p = await centre(page, `#ev${CHELYABINSK}`);
    await page.mouse.click(p.x, p.y);
    await page.mouse.move(p.x + 300, p.y + 200);
    await settle(page);
    await expect(page.locator("#tip")).toHaveClass(/pin/);
    const link = page.locator("#tipBody a");
    await expect(link).toHaveAttribute("href", "https://en.wikipedia.org/wiki/Chelyabinsk_meteor");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(page.locator("#map")).toHaveScreenshot("chelyabinsk-pinned.png");
    await page.keyboard.press("Escape");
    await expect(page.locator("#tip")).toHaveAttribute("aria-hidden", "true");
  });
});
