import { expect, open, settle, tab, test } from "./fixtures.ts";

test.describe("how often", () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    await tab(page, "How often");
  });

  test("chart", async ({ page }) => {
    await expect(page.locator("#freq")).toHaveScreenshot("freq.png");
    expect(await page.locator(".ffigs").innerText()).toMatchSnapshot("freq-figures.txt");
    expect(await page.locator("#fNote").innerText()).toMatchSnapshot("freq-note.txt");
  });

  test("crosshair via the keyboard", async ({ page }) => {
    await page.locator("#fsvg").focus();
    await settle(page);
    const tip = page.locator("#tipBody");
    await expect(tip).toContainText("1 kt or more");
    expect(await tip.innerText()).toMatchSnapshot("cross-1kt.txt");
    for (let k = 0; k < 10; k++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowUp");
    await settle(page);
    expect(await tip.innerText()).toMatchSnapshot("cross-after-keys.txt");
    await expect(page.locator("#freq")).toHaveScreenshot("freq-cross.png");
  });

  test("table open", async ({ page }) => {
    await page.getByText("Show as a table").click();
    await settle(page);
    await expect(page.locator("#fTabWrap")).toHaveScreenshot("freq-table.png");
    expect(await page.locator("#fTab").innerText()).toMatchSnapshot("freq-table.txt");
  });

  test("follows the energy slider", async ({ page }) => {
    await page.locator("#ePre").getByRole("button", { name: "10 kt and up" }).click();
    await settle(page);
    await expect(page.locator("#freq")).toHaveScreenshot("freq-10kt.png");
    expect(await page.locator("#fNote").innerText()).toMatchSnapshot("freq-10kt-note.txt");
  });
});
