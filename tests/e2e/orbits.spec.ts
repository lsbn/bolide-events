import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";

import { centre, CHELYABINSK, expect, open, settle, tab, test } from "./fixtures.ts";

type Orbit = { a: number; e: number; i: number; q: number; Q: number; period: number };
const golden: { orbit: Orbit | null }[] = JSON.parse(
  readFileSync("tests/golden/events.json", "utf8"),
);

// the tooltip text the golden elements give, so the browser and the golden fixtures check each other
function orbitLine(o: Orbit) {
  const deg = ((o.i * 180) / Math.PI).toFixed(1);
  return `a ${o.a.toFixed(2)} AU · e ${o.e.toFixed(2)} · i ${deg}°`;
}

/** screen points along an orbit path, farthest from the Sun first, where fewer orbits overlap */
async function pointsOnOrbit(page: Page, i: number) {
  return page.evaluate((id) => {
    const path = document.getElementById(id) as unknown as SVGPathElement;
    const m = path.getScreenCTM()!;
    const len = path.getTotalLength();
    const pts = [];
    for (let k = 0; k < 60; k++) {
      const p = path.getPointAtLength((len * k) / 60);
      const s = new DOMPoint(p.x, p.y).matrixTransform(m);
      pts.push({ x: s.x + scrollX, y: s.y + scrollY, r: Math.hypot(p.x, p.y) });
    }
    return pts.sort((a, b) => b.r - a.r);
  }, `orb${i}`);
}

test.describe("orbits", () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    await tab(page, "Where they came from");
  });

  test("orbit tab", async ({ page }) => {
    await expect(page.locator("#orbit")).toHaveScreenshot("orbit.png");
    expect(await page.locator("#orbit ~ [data-tab=orb] .ocount").innerText()).toMatchSnapshot(
      "orbit-count.txt",
    );
  });

  test("zoomed", async ({ page }) => {
    await page.locator("#orbit").getByRole("button", { name: "Zoom in" }).click();
    await page.locator("#orbit").getByRole("button", { name: "Zoom in" }).click();
    await settle(page);
    await expect(page.locator("#orbit")).toHaveScreenshot("orbit-zoomed.png");
  });

  test("orbit hover", async ({ page }) => {
    const tip = page.locator("#tipBody");
    let found = false;
    for (const p of await pointsOnOrbit(page, CHELYABINSK)) {
      await page.mouse.move(p.x, p.y);
      if ((await tip.innerText()).includes("Chelyabinsk")) {
        found = true;
        break;
      }
    }
    expect(found, "a point on the Chelyabinsk orbit that hovers it").toBe(true);
    await settle(page);
    await expect(tip).toContainText(orbitLine(golden[CHELYABINSK].orbit!));
    expect(await tip.innerText()).toMatchSnapshot("chelyabinsk-orbit.txt");
    await expect(page.locator("#orbit")).toHaveScreenshot("orbit-hover.png");
  });

  test('"well-measured" off', async ({ page }) => {
    await page.getByRole("button", { name: "Only well-measured orbits" }).click();
    await settle(page);
    await expect(page.locator("#orbit")).toHaveScreenshot("orbit-all.png");
    expect(await page.locator("#orbit ~ [data-tab=orb] .ocount").innerText()).toMatchSnapshot(
      "orbit-all-count.txt",
    );
  });

  test("arrival-direction chart", async ({ page }) => {
    await expect(page.locator("#skywrap")).toHaveScreenshot("sky.png");
    const p = await centre(page, `.sk[data-i="${CHELYABINSK}"]`);
    await page.mouse.move(p.x, p.y);
    await settle(page);
    const tip = page.locator("#skywrap #tipBody");
    await expect(tip).toContainText(orbitLine(golden[CHELYABINSK].orbit!));
    await expect(page.locator("#skywrap")).toHaveScreenshot("sky-hover.png");
  });

  test("tooltip text matches the golden orbit elements", async ({ page }) => {
    for (const i of golden
      .flatMap((g, k) => (g.orbit && g.orbit.e < 1 ? [k] : []))
      .slice(0, 400)
      .filter((_, k) => k % 40 === 0)) {
      const dot = page.locator(`.sk[data-i="${i}"]`);
      if (!(await dot.evaluate((el) => !el.classList.contains("off")))) continue;
      await dot.dispatchEvent("click", { bubbles: true });
      await expect(page.locator("#tipBody")).toContainText(orbitLine(golden[i].orbit!));
      await page.keyboard.press("Escape");
    }
  });
});
