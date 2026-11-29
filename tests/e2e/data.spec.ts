import { readFileSync } from "node:fs";

import { expect, open, settle, test } from "./fixtures.ts";

const golden = JSON.parse(readFileSync("tests/golden/parse.json", "utf8"));

test.describe("data panel", () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    await page.getByText("Refresh data").click();
    await settle(page);
  });

  test("refresh panel open", async ({ page }) => {
    await expect(page.locator("section.ctl.data")).toHaveScreenshot("refresh-open.png");
    await expect(page.locator("#apiLink")).toHaveAttribute(
      "href",
      "https://ssd-api.jpl.nasa.gov/fireball.api?req-loc=true&vel-comp=true",
    );
  });

  test("invalid paste", async ({ page }) => {
    await page.getByRole("textbox", { name: "Paste NASA API response" }).fill("not json");
    await page.getByRole("button", { name: "Load pasted data" }).click();
    await settle(page);
    await expect(page.locator("#dataMsg")).toHaveText(golden.errors.invalidJson);
    await expect(page.locator("#dataMsg")).toHaveClass("bad");
    await expect(page.locator("section.ctl.data")).toHaveScreenshot("paste-invalid.png");
  });

  test("empty paste", async ({ page }) => {
    await page.getByRole("button", { name: "Load pasted data" }).click();
    await expect(page.locator("#dataMsg")).toHaveText("Paste the JSON first.");
  });

  test("valid file loaded", async ({ page }) => {
    await page.locator("#fileIn").setInputFiles("tests/fixtures/fireball-api.json");
    await expect(page.locator("#dataMsg")).toHaveClass("ok");
    await settle(page);
    expect(await page.locator("#dataMsg").innerText()).toMatchSnapshot("file-loaded-message.txt");
    expect(await page.locator(".figs").first().innerText()).toMatchSnapshot(
      "file-loaded-figures.txt",
    );
    await expect(page.locator("#dataRead")).toHaveText(
      `${golden.sample.length} events · latest 4 Oct 2026`,
    );
    await expect(page.locator("section.ctl.data")).toHaveScreenshot("file-loaded.png");
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("bolide-data-v1") ?? "null"),
    );
    expect(stored.rows).toEqual(golden.sample);
    expect(stored.loaded).toBe("29 Nov 2026");
    await page.getByRole("button", { name: "Back to built-in data" }).click();
    await expect(page.locator("#dataMsg")).toHaveText("Back to the built-in data.");
    await expect(page.locator("#dataRead")).toHaveText("887 events · latest 4 Oct 2026");
  });
});
